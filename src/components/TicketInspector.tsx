import type { SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { PROVIDER_MAP } from '../utils/dataLoader';
import { getTzOffsetLabel, type RenderedEventInstance } from '../utils/timezone';
import {
  DateBehaviorIcon,
  EventTypeIcon,
  getBehaviorColorVars,
  ProviderLogo,
} from './Icons';

interface TicketInspectorProps {
  lang: SupportedLang;
  t: UITranslations;
  timezone: string;
  selected: RenderedEventInstance | null;
  sameDayInstances: RenderedEventInstance[];
  onSelectInstance: (id: string) => void;
}

export function TicketInspector({
  lang,
  t,
  timezone,
  selected,
  sameDayInstances,
  onSelectInstance,
}: TicketInspectorProps) {
  if (!selected) {
    return (
      <aside className="xl:col-span-4 glass-panel rounded-2xl p-8 text-center text-xs" style={{ color: 'var(--g-muted)' }}>
        {t.noEventsMonth}
      </aside>
    );
  }

  const { event } = selected;
  const copy = event.copy[lang];
  const tzOffset = getTzOffsetLabel(timezone);
  const sc = getBehaviorColorVars(event.dateBehavior);

  return (
    <aside className="xl:col-span-4 glass-panel rounded-2xl overflow-hidden flex flex-col">
      {/* Same-Day Multi-Provider Switcher Strip */}
      {sameDayInstances.length > 1 && (
        <div
          className="px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap"
          style={{
            background: 'var(--g-card-sub)',
            borderBottom: '1px solid var(--g-border-soft)',
          }}
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--g-muted)' }}>
            {t.sameDayCount(sameDayInstances.length)}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {sameDayInstances.map((inst) => {
              const isCur = inst.instanceId === selected.instanceId;
              return (
                <button
                  key={inst.instanceId}
                  type="button"
                  onClick={() => onSelectInstance(inst.instanceId)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all"
                  style={{
                    background: isCur ? 'var(--g-card-solid)' : 'transparent',
                    color: `var(--p-${inst.event.provider})`,
                    border: `1px solid ${
                      isCur ? `var(--p-${inst.event.provider})` : 'var(--g-border-soft)'
                    }`,
                  }}
                >
                  <ProviderLogo provider={inst.event.provider} size={13} />
                  <span>{PROVIDER_MAP[inst.event.provider].name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ticket Header + Body (Keyed by instanceId for crisp reveal + shimmer on card/boost) */}
      <div key={`${selected.instanceId}-${timezone}`} className="anim-ticket-reveal flex flex-col">
      <div
        className={`p-5 space-y-3 ${
          event.eventType === 'reset_card' || event.eventType === 'multiplier_boost'
            ? 'ticket-shimmer-wrap'
            : ''
        }`}
        style={{ background: `var(--p-${event.provider}-bg)` }}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-xs shadow-sm"
            style={{ background: 'var(--g-card-solid)', color: `var(--p-${event.provider})` }}
          >
            <ProviderLogo provider={event.provider} size={17} />
            <span>{PROVIDER_MAP[event.provider].name}</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {event.status === 'upcoming' && (
              <span
                className="text-xs font-bold px-2.5 py-1 rounded-full"
                style={{ background: 'var(--s-recurring-bg)', color: 'var(--s-recurring-fg)' }}
              >
                ⏳ {t.status.upcoming}
              </span>
            )}
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ background: 'var(--g-card-solid)', color: 'var(--g-text)' }}
            >
              {t.verify[event.verification]}
            </span>
          </div>
        </div>

        <h3 className="text-base font-bold leading-snug">{copy.title}</h3>

        {/* Decoded Icon Badges + Benefit Value */}
        <div className="flex flex-wrap gap-2 pt-0.5">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold"
            style={{ background: 'var(--g-card-solid)', color: `var(--p-${event.provider})` }}
          >
            <EventTypeIcon type={event.eventType} size={14} />
            <span>{t.eventTypes[event.eventType]}</span>
          </span>

          {event.benefitValue && (
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold"
              style={{ background: 'var(--g-card-solid)', color: 'var(--g-text)' }}
            >
              {event.benefitValue}
            </span>
          )}

          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold"
            style={{ background: sc.bg, color: sc.fg }}
          >
            <DateBehaviorIcon behavior={event.dateBehavior} size={13} />
            <span>{t.shiftShort[event.dateBehavior]}</span>
          </span>
        </div>
      </div>

      {/* Perforated Ticket Divider */}
      <div className="ticket-notch py-2.5 px-5 flex items-center" style={{ background: 'var(--g-card)' }}>
        <div className="w-full" style={{ borderTop: '2px dashed var(--g-dash)' }} />
      </div>

      {/* Ticket Body */}
      <div className="p-5 pt-1.5 space-y-4">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--g-text-2)' }}>
          {copy.summary}
        </p>

        {/* Highlighted Shift Rule Callout */}
        <div className="rounded-xl p-3.5 space-y-1.5" style={{ background: sc.bg }}>
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: sc.fg }}>
            <DateBehaviorIcon behavior={event.dateBehavior} size={14} />
            <span>{t.shiftFull[event.dateBehavior]}</span>
          </div>
          <div className="text-xs leading-relaxed" style={{ color: 'var(--g-text)' }}>
            {copy.shiftNote}
          </div>
        </div>

        {/* Timezone & Rule Spec Table */}
        <div
          className="rounded-xl p-3.5 space-y-2.5 text-xs"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--g-muted)' }}>{t.labels.localTime}</span>
            <span className="font-mono font-bold tabular-nums text-right" style={{ color: 'var(--g-text)' }}>
              {event.timeTbd
                ? `${selected.localStart.dateStr} · ${t.timeTbdLabel}`
                : `${selected.localStart.dateStr} ${selected.localStart.timeStr} (${tzOffset})`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--g-muted)' }}>{t.labels.utcTime}</span>
            <span className="font-mono tabular-nums" style={{ color: 'var(--g-muted)' }}>
              {event.timeTbd
                ? `${selected.utcStart.dateStr} · TBD`
                : `${selected.utcStart.dateStr} ${selected.utcStart.timeStr} UTC`}
            </span>
          </div>

          {event.status === 'upcoming' && (
            <div
              className="rounded-lg px-2.5 py-2 text-xs leading-relaxed"
              style={{
                background: 'var(--s-recurring-bg)',
                color: 'var(--s-recurring-fg)',
              }}
            >
              ⏳ {t.upcomingAutoUpdateHint}
            </div>
          )}

          {event.recurrence?.windowLabel?.[lang] && (
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--g-muted)' }}>{t.labels.recurrence}</span>
              <span className="font-semibold text-right" style={{ color: 'var(--s-recurring-fg)' }}>
                {event.recurrence.windowLabel[lang]}
              </span>
            </div>
          )}

          <div
            className="flex items-center justify-between gap-2 pt-2"
            style={{ borderTop: '1px solid var(--g-border-soft)' }}
          >
            <span style={{ color: 'var(--g-muted)' }}>{t.labels.activation}</span>
            <span className="font-semibold">{t.trigger[event.trigger]}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--g-muted)' }}>{t.labels.consumptionOrder}</span>
            <span className="font-medium text-right">{t.consumption[event.consumptionOrder]}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--g-muted)' }}>{t.labels.expires}</span>
            <span className="font-mono font-semibold tabular-nums">
              {selected.localExpires
                ? `${selected.localExpires.dateStr} ${selected.localExpires.timeStr}`
                : t.labels.noExpire}
            </span>
          </div>
        </div>

        {/* Plans */}
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--g-muted)' }}>
            {t.labels.plans}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {event.plans.map((plan) => (
              <span
                key={plan}
                className="text-xs font-medium px-2.5 py-1 rounded-lg"
                style={{
                  background: 'var(--g-card-sub)',
                  border: '1px solid var(--g-border-soft)',
                  color: 'var(--g-text-2)',
                }}
              >
                {plan}
              </span>
            ))}
          </div>
        </div>

        {/* Sources */}
        {event.sources.length > 0 && (
          <div className="space-y-1.5 pt-2" style={{ borderTop: '1px solid var(--g-border-soft)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--g-muted)' }}>
              {t.labels.sources}
            </div>
            <div className="flex flex-col gap-1">
              {event.sources.map((src) => (
                <a
                  key={src}
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs truncate hover:underline font-mono"
                  style={{ color: `var(--p-${event.provider})` }}
                >
                  ↗ {src}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
      </div>
    </aside>
  );
}
