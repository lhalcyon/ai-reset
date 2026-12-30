import type { ProviderId, SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { META, PROVIDERS, type CumulativeStats } from '../utils/dataLoader';
import { ProviderLogo } from './Icons';

interface StatsAndProvidersProps {
  lang: SupportedLang;
  t: UITranslations;
  providerFilter: ProviderId | 'all';
  stats: CumulativeStats;
  onSelectProvider: (p: ProviderId | 'all') => void;
}

export function StatsAndProviders({
  lang,
  t,
  providerFilter,
  stats,
  onSelectProvider,
}: StatsAndProvidersProps) {
  return (
    <section className="space-y-3">
      {/* Top 3 Provider Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {PROVIDERS.map((p) => {
          const isSelected = providerFilter === p.id;
          const count = stats.byProvider[p.id];
          const sharePct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProvider(isSelected ? 'all' : p.id)}
              className="glass-panel rounded-2xl p-4 text-left cursor-pointer transition-all hover:-translate-y-0.5 space-y-3"
              style={{
                border: `1.5px solid ${isSelected ? `var(--p-${p.id})` : 'var(--g-border)'}`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: `var(--p-${p.id}-bg)`,
                      color: `var(--p-${p.id})`,
                      border: `1px solid var(--p-${p.id}-border)`,
                    }}
                  >
                    <ProviderLogo provider={p.id} size={19} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold flex items-center gap-1.5">
                      <span>{p.name}</span>
                      {isSelected && (
                        <span
                          className="text-xs px-1.5 py-0.5 rounded-md font-medium"
                          style={{ background: `var(--p-${p.id}-bg)`, color: `var(--p-${p.id})` }}
                        >
                          ✓
                        </span>
                      )}
                    </div>
                    <div className="text-xs truncate" style={{ color: 'var(--g-muted)' }}>
                      {p.products}
                    </div>
                  </div>
                </div>
                <span
                  className="text-xs font-mono font-bold px-2.5 py-1 rounded-full shrink-0"
                  style={{ background: `var(--p-${p.id}-bg)`, color: `var(--p-${p.id})` }}
                >
                  {t.labels.providerEvents(count)}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="truncate" style={{ color: 'var(--g-muted)' }}>
                    {p.regularRule[lang]}
                  </span>
                  <span className="font-mono font-semibold tabular-nums shrink-0" style={{ color: 'var(--g-text-2)' }}>
                    {sharePct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--g-card-sub)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(sharePct, 8)}%`, background: `var(--p-${p.id})` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Compact Cumulative Stats Strip Since 2026-12 */}
      <div className="glass-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--g-muted)' }}>
          <span>📊</span>
          <span>{t.trackingSince(META.trackingStartMonth)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-1.5">
            <span style={{ color: 'var(--g-muted)' }}>{t.stats.total}</span>
            <span className="font-mono font-bold text-sm tabular-nums">{stats.total}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span style={{ color: 'var(--g-muted)' }}>{t.stats.quotaReset}</span>
            <span className="font-mono font-bold text-sm tabular-nums" style={{ color: 'var(--p-openai)' }}>
              {stats.quotaReset}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span style={{ color: 'var(--g-muted)' }}>{t.stats.resetCard}</span>
            <span className="font-mono font-bold text-sm tabular-nums" style={{ color: 'var(--p-anthropic)' }}>
              {stats.resetCard}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span style={{ color: 'var(--g-muted)' }}>{t.stats.perks}</span>
            <span className="font-mono font-bold text-sm tabular-nums" style={{ color: 'var(--p-google)' }}>
              {stats.perks}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
