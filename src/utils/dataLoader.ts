import providersRaw from '../../data/providers.json';
import metaRaw from '../../data/meta.json';
import type { CalendarEvent, MetaInfo, MonthlyEventsFile, ProviderId, ProviderInfo } from '../../data/schema';

// Dynamically bundle all monthly event files from data/events/*.json
const monthlyModules = import.meta.glob<MonthlyEventsFile>('../../data/events/*.json', {
  eager: true,
  import: 'default',
});

export const META: MetaInfo = metaRaw as MetaInfo;
export const PROVIDERS: ProviderInfo[] = (providersRaw as { providers: ProviderInfo[] }).providers;

export const PROVIDER_MAP: Record<ProviderId, ProviderInfo> = PROVIDERS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<ProviderId, ProviderInfo>,
);

export const ALL_EVENTS: CalendarEvent[] = Object.values(monthlyModules)
  .filter((mod) => mod && mod.month >= META.trackingStartMonth)
  .flatMap((mod) => mod.events)
  .map((ev) => ({
    ...ev,
    status: ev.status ?? 'confirmed',
    timeTbd: ev.timeTbd ?? false,
    consumptionOrder: ev.consumptionOrder ?? 'not_applicable',
    sources: ev.sources ?? [],
  }))
  .sort((a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime());

export interface CumulativeStats {
  total: number;
  quotaReset: number;
  resetCard: number;
  perks: number;
  byProvider: Record<ProviderId, number>;
}

export function computeStats(events: CalendarEvent[]): CumulativeStats {
  const stats: CumulativeStats = {
    total: events.length,
    quotaReset: 0,
    resetCard: 0,
    perks: 0,
    byProvider: { openai: 0, anthropic: 0, google: 0 },
  };

  for (const ev of events) {
    stats.byProvider[ev.provider] += 1;
    if (ev.eventType === 'quota_reset') stats.quotaReset += 1;
    else if (ev.eventType === 'reset_card') stats.resetCard += 1;
    else if (
      ev.eventType === 'multiplier_boost' ||
      ev.eventType === 'bonus_credit' ||
      ev.eventType === 'promo_unlock'
    ) {
      stats.perks += 1;
    }
  }

  return stats;
}

export function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number);
  return { year: y || 2026, month: m || 12 };
}
