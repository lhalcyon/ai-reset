import type { EventType, ProviderId, SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { META, PROVIDER_MAP } from '../utils/dataLoader';
import {
  buildMonthGrid,
  compareYearMonth,
  formatMonthTitle,
  getTzOffsetLabel,
  parseInTimezone,
  type RenderedEventInstance,
} from '../utils/timezone';
import {
  DateBehaviorIcon,
  EventTypeIcon,
  getBehaviorColorVars,
  ProviderLogo,
} from './Icons';

interface CalendarPanelProps {
  lang: SupportedLang;
  t: UITranslations;
  timezone: string;
  year: number;
  month: number;
  minYear: number;
  minMonth: number;
  viewMode: 'calendar' | 'list';
  providerFilter: ProviderId | 'all';
  typeFilter: EventType | 'all';
  instances: RenderedEventInstance[];
  selectedInstanceId: string;
  onChangeMonth: (delta: number) => void;
  onJumpToday: () => void;
  onChangeView: (v: 'calendar' | 'list') => void;
  onSelectProvider: (p: ProviderId | 'all') => void;
  onSelectType: (et: EventType | 'all') => void;
  onSelectInstance: (id: string) => void;
}

const EVENT_TYPES: EventType[] = [
  'quota_reset',
  'reset_card',
  'multiplier_boost',
  'bonus_credit',
  'promo_unlock',
  'policy_change',
];

export function CalendarPanel({
  lang,
  t,
  timezone,
  year,
  month,
  minYear,
  minMonth,
  viewMode,
  providerFilter,
  typeFilter,
  instances,
  selectedInstanceId,
  onChangeMonth,
  onJumpToday,
  onChangeView,
  onSelectProvider,
  onSelectType,
  onSelectInstance,
}: CalendarPanelProps) {
  const tzOffset = getTzOffsetLabel(timezone);
  const cells = buildMonthGrid(year, month);
  const todayLocal = parseInTimezone(new Date().toISOString(), timezone);
  const canGoPrev = compareYearMonth(year, month, minYear, minMonth) > 0;
  const issueUrl = META.repoUrl
    ? `${META.repoUrl.replace(/\/$/, '')}/issues/new?template=submit-event.yml`
    : '#';

  return (
    <div className="xl:col-span-8 glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
      {/* Toolbar: Month Nav + Logo Filters + View Toggle */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3"
        style={{ borderBottom: '1px solid var(--g-border-soft)' }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center rounded-xl p-0.5"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => onChangeMonth(-1)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              style={{ color: 'var(--g-text)' }}
              aria-label="Previous Month"
            >
              ‹
            </button>
            <h2 className="px-2.5 text-sm sm:text-base font-bold tracking-tight tabular-nums">
              {formatMonthTitle(year, month, lang)}
            </h2>
            <button
              type="button"
              onClick={() => onChangeMonth(1)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer"
              style={{ color: 'var(--g-text)' }}
              aria-label="Next Month"
            >
              ›
            </button>
          </div>

          <button
            type="button"
            onClick={onJumpToday}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
            style={{
              background: 'var(--g-card-sub)',
              color: 'var(--g-text-2)',
              border: '1px solid var(--g-border-soft)',
            }}
          >
            {t.jumpToday}
          </button>

          <span
            className="text-xs font-mono px-2 py-0.5 rounded-lg font-semibold"
            style={{
              background: 'var(--g-card-sub)',
              color: 'var(--g-muted)',
              border: '1px solid var(--g-border-soft)',
            }}
          >
            {tzOffset}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Logo Filter Pills */}
          <div
            className="inline-flex items-center rounded-xl p-1 gap-0.5"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            <button
              type="button"
              onClick={() => onSelectProvider('all')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: providerFilter === 'all' ? 'var(--g-card-solid)' : 'transparent',
                color: providerFilter === 'all' ? 'var(--g-text)' : 'var(--g-muted)',
                boxShadow: providerFilter === 'all' ? 'var(--g-shadow-sm)' : 'none',
              }}
            >
              {t.all}
            </button>
            {(['openai', 'anthropic', 'google'] as ProviderId[]).map((p) => {
              const active = providerFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSelectProvider(active ? 'all' : p)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center"
                  style={{
                    background: active ? 'var(--g-card-solid)' : 'transparent',
                    color: active ? `var(--p-${p})` : 'var(--g-muted)',
                    boxShadow: active ? 'var(--g-shadow-sm)' : 'none',
                  }}
                  title={PROVIDER_MAP[p].name}
                >
                  <ProviderLogo provider={p} size={15} />
                </button>
              );
            })}
          </div>

          {/* Month / List Toggle */}
          <div
            className="inline-flex items-center rounded-xl p-1"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            <button
              type="button"
              onClick={() => onChangeView('calendar')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: viewMode === 'calendar' ? 'var(--g-card-solid)' : 'transparent',
                color: viewMode === 'calendar' ? 'var(--g-text)' : 'var(--g-muted)',
              }}
            >
              {t.viewCalendar}
            </button>
            <button
              type="button"
              onClick={() => onChangeView('list')}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: viewMode === 'list' ? 'var(--g-card-solid)' : 'transparent',
                color: viewMode === 'list' ? 'var(--g-text)' : 'var(--g-muted)',
              }}
            >
              {t.viewList}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Icon Legend + Event-Type Quick Filter Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs px-3 py-2 rounded-xl"
        style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold mr-1" style={{ color: 'var(--g-muted)' }}>
            {t.labels.legendMode}:
          </span>
          {EVENT_TYPES.map((et) => {
            const active = typeFilter === et;
            return (
              <button
                key={et}
                type="button"
                onClick={() => onSelectType(active ? 'all' : et)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--g-card-solid)' : 'transparent',
                  color: active ? 'var(--g-text)' : 'var(--g-text-2)',
                  border: active ? '1px solid var(--g-border)' : '1px solid transparent',
                }}
              >
                <EventTypeIcon type={et} size={13} />
                <span>{t.eventTypes[et]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold" style={{ color: 'var(--g-muted)' }}>
            {t.labels.legendShift}:
          </span>
          {(['shifted', 'rolling', 'fixed', 'recurring', 'one_time'] as const).map((b) => {
            const c = getBehaviorColorVars(b);
            return (
              <span
                key={b}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-medium"
                style={{ background: c.bg, color: c.fg }}
              >
                <DateBehaviorIcon behavior={b} size={11} />
                <span>{t.shiftShort[b]}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Main Content: Calendar Grid or Timeline List */}
      {viewMode === 'calendar' ? (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[580px] space-y-2">
            <div className="grid grid-cols-7 gap-2">
              {t.weekdays.map((w) => (
                <div
                  key={w}
                  className="text-xs font-semibold text-center py-0.5"
                  style={{ color: 'var(--g-muted)' }}
                >
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {cells.map((cell, idx) => {
                const isToday =
                  cell.day !== null &&
                  todayLocal.year === year &&
                  todayLocal.month === month &&
                  todayLocal.day === cell.day;

                const dayInstances =
                  cell.day !== null
                    ? instances.filter((inst) => inst.localStart.day === cell.day)
                    : [];

                const selectedInCell = dayInstances.find(
                  (inst) => inst.instanceId === selectedInstanceId,
                );

                return (
                  <div
                    key={`${year}-${month}-${idx}`}
                    className="min-h-[96px] rounded-2xl p-1.5 sm:p-2 flex flex-col gap-1.5 transition-all"
                    style={{
                      background:
                        cell.day === null
                          ? 'var(--g-cell-empty)'
                          : isToday
                            ? 'var(--g-today-bg)'
                            : 'var(--g-card-sub)',
                      border: `1.5px solid ${
                        selectedInCell
                          ? `var(--p-${selectedInCell.event.provider})`
                          : isToday
                            ? 'var(--g-today-ring)'
                            : cell.day !== null
                              ? 'var(--g-border-soft)'
                              : 'transparent'
                      }`,
                    }}
                  >
                    {cell.day !== null && (
                      <>
                        <div className="flex items-center justify-between px-0.5">
                          <span
                            className="text-xs font-bold tabular-nums"
                            style={{
                              color: isToday
                                ? 'var(--g-today-ring)'
                                : dayInstances.length > 0
                                  ? 'var(--g-text)'
                                  : 'var(--g-muted)',
                            }}
                          >
                            {cell.day}
                          </span>
                          <div className="flex items-center gap-1">
                            {dayInstances.length > 1 && (
                              <span
                                className="text-xs font-mono font-bold px-1 rounded"
                                style={{
                                  background: 'var(--g-card-solid)',
                                  color: 'var(--g-muted)',
                                  border: '1px solid var(--g-border-soft)',
                                }}
                              >
                                ×{dayInstances.length}
                              </span>
                            )}
                            {isToday && (
                              <span
                                className="text-xs font-bold px-1.5 rounded-md"
                                style={{ background: 'var(--g-today-ring)', color: '#FFFFFF' }}
                              >
                                {t.today}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Ultra-Minimal Icon-First Stacked Pills */}
                        <div className="flex flex-col gap-1">
                          {dayInstances.map((inst) => {
                            const { event } = inst;
                            const active = inst.instanceId === selectedInstanceId;
                            const sc = getBehaviorColorVars(event.dateBehavior);
                            const tooltip = `${PROVIDER_MAP[event.provider].name} · ${t.eventTypes[event.eventType]} · ${t.shiftShort[event.dateBehavior]} (${inst.localStart.timeStr} ${tzOffset})`;

                            return (
                              <button
                                key={inst.instanceId}
                                type="button"
                                onClick={() => onSelectInstance(inst.instanceId)}
                                title={tooltip}
                                className="w-full h-7 px-1.5 rounded-xl flex items-center justify-between gap-1 cursor-pointer transition-all hover:scale-[1.03]"
                                style={{
                                  background: active
                                    ? 'var(--g-card-solid)'
                                    : `var(--p-${event.provider}-bg)`,
                                  border: `1.5px solid ${
                                    active
                                      ? `var(--p-${event.provider})`
                                      : `var(--p-${event.provider}-border)`
                                  }`,
                                  boxShadow: active
                                    ? `0 0 0 2px var(--p-${event.provider}-bg), var(--g-shadow-sm)`
                                    : 'none',
                                }}
                              >
                                <span
                                  className="flex items-center"
                                  style={{ color: `var(--p-${event.provider})` }}
                                >
                                  <ProviderLogo provider={event.provider} size={15} />
                                </span>
                                <span className="flex items-center gap-1">
                                  <span
                                    className="w-5 h-5 rounded-md flex items-center justify-center"
                                    style={{ color: `var(--p-${event.provider})` }}
                                  >
                                    <EventTypeIcon type={event.eventType} size={13} />
                                  </span>
                                  <span
                                    className="w-5 h-5 rounded-md flex items-center justify-center"
                                    style={{ background: sc.bg, color: sc.fg }}
                                  >
                                    <DateBehaviorIcon behavior={event.dateBehavior} size={12} />
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {instances.length === 0 ? (
            <div
              className="py-12 text-center text-xs rounded-2xl"
              style={{ background: 'var(--g-card-sub)', color: 'var(--g-muted)' }}
            >
              {t.noEventsMonth}
            </div>
          ) : (
            instances.map((inst) => {
              const { event } = inst;
              const active = inst.instanceId === selectedInstanceId;
              const sc = getBehaviorColorVars(event.dateBehavior);

              return (
                <button
                  key={inst.instanceId}
                  type="button"
                  onClick={() => onSelectInstance(inst.instanceId)}
                  className="w-full text-left p-3.5 rounded-2xl cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    background: active ? 'var(--g-card-solid)' : 'var(--g-card-sub)',
                    border: `1.5px solid ${
                      active ? `var(--p-${event.provider})` : 'var(--g-border-soft)'
                    }`,
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: `var(--p-${event.provider}-bg)`,
                        color: `var(--p-${event.provider})`,
                        border: `1px solid var(--p-${event.provider}-border)`,
                      }}
                    >
                      <ProviderLogo provider={event.provider} size={20} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{event.copy[lang].title}</div>
                      <div className="text-xs mt-0.5 font-mono tabular-nums" style={{ color: 'var(--g-muted)' }}>
                        {inst.localStart.dateStr} {inst.localStart.timeStr} ({tzOffset}) ·{' '}
                        {event.plans.join(' / ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg"
                      style={{
                        background: `var(--p-${event.provider}-bg)`,
                        color: `var(--p-${event.provider})`,
                      }}
                    >
                      <EventTypeIcon type={event.eventType} size={13} />
                      <span>{t.eventTypes[event.eventType]}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg"
                      style={{ background: sc.bg, color: sc.fg }}
                    >
                      <DateBehaviorIcon behavior={event.dateBehavior} size={12} />
                      <span>{t.shiftShort[event.dateBehavior]}</span>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Footer Actions: Hint + .ics + Submit Intel */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs" style={{ color: 'var(--g-muted)' }}>
        <span>💡 {t.tzHint}</span>
        <div className="flex items-center gap-3">
          <a
            href="./calendar.ics"
            download="ai-reset-calendar.ics"
            className="font-semibold hover:underline"
            style={{ color: 'var(--p-google)' }}
          >
            📅 {t.labels.subscribeIcs}
          </a>
          <a
            href={issueUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold hover:underline"
            style={{ color: 'var(--p-openai)' }}
          >
            ＋ {t.labels.submitIntel}
          </a>
        </div>
      </div>
    </div>
  );
}
