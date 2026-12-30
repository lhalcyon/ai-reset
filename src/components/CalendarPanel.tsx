import type { CSSProperties } from 'react';
import { useState } from 'react';
import type { EventType, ProviderId, SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { META, PROVIDER_MAP, type CumulativeStats } from '../utils/dataLoader';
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
  monthNavDir: 'next' | 'prev' | 'none';
  minYear: number;
  minMonth: number;
  viewMode: 'calendar' | 'list';
  providerFilter: ProviderId | 'all';
  typeFilter: EventType | 'all';
  stats: CumulativeStats;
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
  monthNavDir,
  minYear,
  minMonth,
  viewMode,
  providerFilter,
  typeFilter,
  stats,
  instances,
  selectedInstanceId,
  onChangeMonth,
  onJumpToday,
  onChangeView,
  onSelectProvider,
  onSelectType,
  onSelectInstance,
}: CalendarPanelProps) {
  const [showMobileLegend, setShowMobileLegend] = useState(false);

  const tzOffset = getTzOffsetLabel(timezone);
  const cells = buildMonthGrid(year, month);
  const todayLocal = parseInTimezone(new Date().toISOString(), timezone);
  const canGoPrev = compareYearMonth(year, month, minYear, minMonth) > 0;
  const issueUrl = META.repoUrl
    ? `${META.repoUrl.replace(/\/$/, '')}/issues/new?template=submit-event.yml`
    : '#';

  const handleMobileDaySelect = (dayInstances: RenderedEventInstance[]) => {
    if (dayInstances.length === 0) return;
    // If clicking the already-selected day with multiple events, cycle through them!
    const currentIdx = dayInstances.findIndex((i) => i.instanceId === selectedInstanceId);
    const nextInst =
      currentIdx >= 0
        ? dayInstances[(currentIdx + 1) % dayInstances.length]
        : dayInstances[0];
    onSelectInstance(nextInst.instanceId);
  };

  const filterPulseKey = `${providerFilter}-${typeFilter}-${timezone}`;
  const isFilteredSpotlight = providerFilter !== 'all' || typeFilter !== 'all';
  const monthAnimClass =
    monthNavDir === 'next'
      ? 'anim-month-next'
      : monthNavDir === 'prev'
        ? 'anim-month-prev'
        : '';

  return (
    <div className="xl:col-span-8 glass-panel rounded-2xl p-3 sm:p-4 space-y-3">
      {/* Compact Toolbar: Month Nav + Provider Logo Quick Filter (with counts!) + View Toggle */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2.5"
        style={{ borderBottom: '1px solid var(--g-border-soft)' }}
      >
        {/* Left: Month Switcher + Today */}
        <div className="flex items-center gap-1.5">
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
            <h2 className="px-2 text-sm sm:text-base font-bold tracking-tight tabular-nums whitespace-nowrap">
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
            className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap"
            style={{
              background: 'var(--g-card-sub)',
              color: 'var(--g-text-2)',
              border: '1px solid var(--g-border-soft)',
            }}
          >
            {t.jumpToday}
          </button>
        </div>

        {/* Right: Provider Logo Pills with counts + View Toggle + Mobile Legend Toggle */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="inline-flex items-center rounded-xl p-0.5 gap-0.5"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            <button
              type="button"
              onClick={() => onSelectProvider('all')}
              className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              style={{
                background: providerFilter === 'all' ? 'var(--g-card-solid)' : 'transparent',
                color: providerFilter === 'all' ? 'var(--g-text)' : 'var(--g-muted)',
                boxShadow: providerFilter === 'all' ? 'var(--g-shadow-sm)' : 'none',
              }}
            >
              <span>{t.all}</span>
              <span className="font-mono opacity-75">{stats.total}</span>
            </button>
            {(['openai', 'anthropic', 'google'] as ProviderId[]).map((p) => {
              const active = providerFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSelectProvider(active ? 'all' : p)}
                  className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  style={{
                    background: active ? 'var(--g-card-solid)' : 'transparent',
                    color: active ? `var(--p-${p})` : 'var(--g-muted)',
                    boxShadow: active ? 'var(--g-shadow-sm)' : 'none',
                  }}
                  title={PROVIDER_MAP[p].name}
                >
                  <ProviderLogo provider={p} size={14} />
                  <span className="font-mono">{stats.byProvider[p]}</span>
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex items-center rounded-xl p-0.5"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            <button
              type="button"
              onClick={() => onChangeView('calendar')}
              className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer"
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
              className="px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                background: viewMode === 'list' ? 'var(--g-card-solid)' : 'transparent',
                color: viewMode === 'list' ? 'var(--g-text)' : 'var(--g-muted)',
              }}
            >
              {t.viewList}
            </button>
          </div>

          {/* Mobile Legend Collapse Button */}
          <button
            type="button"
            onClick={() => setShowMobileLegend((v) => !v)}
            className="sm:hidden px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              background: showMobileLegend ? 'var(--g-card-solid)' : 'var(--g-card-sub)',
              color: 'var(--g-text-2)',
              border: '1px solid var(--g-border-soft)',
            }}
          >
            ? {t.labels.legendToggle}
          </button>
        </div>
      </div>

      {/* Legend + Type Filter Strip: Always visible on desktop (sm:flex), collapsible on H5 mobile so calendar is FIRST! */}
      <div
        className={`${showMobileLegend ? 'flex' : 'hidden sm:flex'} flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs px-2.5 py-1.5 rounded-xl`}
        style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
      >
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-semibold mr-0.5" style={{ color: 'var(--g-muted)' }}>
            {t.labels.legendMode}:
          </span>
          {EVENT_TYPES.map((et) => {
            const active = typeFilter === et;
            return (
              <button
                key={et}
                type="button"
                onClick={() => onSelectType(active ? 'all' : et)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--g-card-solid)' : 'transparent',
                  color: active ? 'var(--g-text)' : 'var(--g-text-2)',
                  border: active ? '1px solid var(--g-border)' : '1px solid transparent',
                }}
              >
                <EventTypeIcon type={et} size={12} />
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

      {/* Main Content: Native Responsive Calendar Grid (NO Horizontal Scroll on H5!) or Timeline List */}
      {viewMode === 'calendar' ? (
        <div key={`${year}-${month}`} className={`space-y-1.5 ${monthAnimClass}`}>
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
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

          {/* 7-Column Responsive Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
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

              const spotlightProvider = dayInstances[0]?.event.provider;
              const cellSpotDelay = cell.day ? `${Math.min(cell.day * 14, 280)}ms` : '0ms';
              const cellStyle: CSSProperties & { '--spot-glow'?: string } = {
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
                ...(isFilteredSpotlight && spotlightProvider
                  ? {
                      '--spot-glow': `var(--p-${spotlightProvider}-border)`,
                      animationDelay: cellSpotDelay,
                    }
                  : {}),
              };

              return (
                <div
                  key={`${year}-${month}-${idx}-${isFilteredSpotlight ? filterPulseKey : 'base'}`}
                  onClick={() => {
                    if (window.innerWidth < 640 && dayInstances.length > 0) {
                      handleMobileDaySelect(dayInstances);
                    }
                  }}
                  className={`min-h-[58px] sm:min-h-[86px] rounded-xl sm:rounded-2xl p-1 sm:p-1.5 flex flex-col gap-1 transition-all ${
                    dayInstances.length > 0 ? 'cursor-pointer sm:cursor-default' : ''
                  } ${isFilteredSpotlight && dayInstances.length > 0 ? 'anim-cell-spot' : ''}`}
                  style={cellStyle}
                >
                  {cell.day !== null && (
                    <>
                      {/* Day Number Row */}
                      <div className="flex items-center justify-between px-0.5">
                        <span
                          className="text-xs font-bold tabular-nums leading-none"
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
                        <div className="flex items-center gap-0.5">
                          {dayInstances.length > 1 && (
                            <span
                              className="hidden sm:inline text-xs font-mono font-bold px-1 rounded leading-tight"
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
                              className="w-1.5 h-1.5 sm:w-auto sm:h-auto sm:px-1.5 rounded-full sm:rounded-md text-xs font-bold leading-tight"
                              style={{ background: 'var(--g-today-ring)', color: '#FFFFFF' }}
                            >
                              <span className="hidden sm:inline">{t.today}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* MOBILE (< sm): Compact Provider Logo Chips with Shift Dot — Zero Horizontal Overflow! */}
                      {dayInstances.length > 0 && (
                        <div className="flex sm:hidden flex-wrap items-center justify-center gap-1 pt-0.5">
                          {dayInstances.map((inst, evIdx) => {
                            const { event } = inst;
                            const active = inst.instanceId === selectedInstanceId;
                            const isUpcoming = event.status === 'upcoming';
                            const sc = getBehaviorColorVars(event.dateBehavior);
                            const delayMs = `${Math.min((cell.day ?? 0) * 14 + evIdx * 45, 340)}ms`;
                            return (
                              <span
                                key={`${inst.instanceId}-${filterPulseKey}`}
                                className="anim-pill-pop relative w-6 h-6 rounded-lg flex items-center justify-center transition-transform active:scale-90"
                                style={{
                                  animationDelay: delayMs,
                                  opacity: isUpcoming && !active ? 0.82 : 1,
                                  background: active
                                    ? 'var(--g-card-solid)'
                                    : `var(--p-${event.provider}-bg)`,
                                  color: `var(--p-${event.provider})`,
                                  border: `1px ${isUpcoming ? 'dashed' : 'solid'} ${
                                    active
                                      ? `var(--p-${event.provider})`
                                      : `var(--p-${event.provider}-border)`
                                  }`,
                                }}
                              >
                                <ProviderLogo provider={event.provider} size={13} />
                                <span
                                  className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full"
                                  style={{
                                    background: sc.fg,
                                    border: '1px solid var(--g-card-solid)',
                                  }}
                                />
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* DESKTOP (>= sm): Crisp Icon-First Stacked Pills with Staggered Ripple Animation */}
                      <div className="hidden sm:flex flex-col gap-1">
                        {dayInstances.map((inst, evIdx) => {
                          const { event } = inst;
                          const active = inst.instanceId === selectedInstanceId;
                          const isUpcoming = event.status === 'upcoming';
                          const sc = getBehaviorColorVars(event.dateBehavior);
                          const timeHint = event.timeTbd
                            ? t.timeTbdLabel
                            : `${inst.localStart.timeStr} ${tzOffset}`;
                          const tooltip = `${isUpcoming ? `[${t.status.upcoming}] ` : ''}${PROVIDER_MAP[event.provider].name} · ${t.eventTypes[event.eventType]} · ${t.shiftShort[event.dateBehavior]} (${timeHint})`;
                          const delayMs = `${Math.min((cell.day ?? 0) * 14 + evIdx * 55, 360)}ms`;

                          return (
                            <button
                              key={`${inst.instanceId}-${filterPulseKey}`}
                              type="button"
                              onClick={() => onSelectInstance(inst.instanceId)}
                              title={tooltip}
                              className="anim-pill-pop event-pill-interactive w-full h-7 px-1.5 rounded-xl flex items-center justify-between gap-1 cursor-pointer"
                              style={{
                                animationDelay: delayMs,
                                opacity: isUpcoming && !active ? 0.85 : 1,
                                background: active
                                  ? 'var(--g-card-solid)'
                                  : `var(--p-${event.provider}-bg)`,
                                border: `1.5px ${isUpcoming ? 'dashed' : 'solid'} ${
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
                                className="provider-logo-wrap flex items-center"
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
      ) : (
        <div key={`list-${year}-${month}-${filterPulseKey}`} className="space-y-2">
          {instances.length === 0 ? (
            <div
              className="py-10 text-center text-xs rounded-2xl"
              style={{ background: 'var(--g-card-sub)', color: 'var(--g-muted)' }}
            >
              {t.noEventsMonth}
            </div>
          ) : (
            instances.map((inst, idx) => {
              const { event } = inst;
              const active = inst.instanceId === selectedInstanceId;
              const sc = getBehaviorColorVars(event.dateBehavior);

              return (
                <button
                  key={inst.instanceId}
                  type="button"
                  onClick={() => onSelectInstance(inst.instanceId)}
                  className="anim-pill-pop event-pill-interactive w-full text-left p-3 rounded-2xl cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  style={{
                    animationDelay: `${Math.min(idx * 35, 320)}ms`,
                    background: active ? 'var(--g-card-solid)' : 'var(--g-card-sub)',
                    border: `1.5px ${event.status === 'upcoming' ? 'dashed' : 'solid'} ${
                      active ? `var(--p-${event.provider})` : 'var(--g-border-soft)'
                    }`,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: `var(--p-${event.provider}-bg)`,
                        color: `var(--p-${event.provider})`,
                        border: `1px ${event.status === 'upcoming' ? 'dashed' : 'solid'} var(--p-${event.provider}-border)`,
                      }}
                    >
                      <ProviderLogo provider={event.provider} size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold truncate flex items-center gap-1.5">
                        {event.status === 'upcoming' && (
                          <span
                            className="text-xs px-1.5 py-0.5 rounded font-semibold shrink-0"
                            style={{ background: 'var(--s-recurring-bg)', color: 'var(--s-recurring-fg)' }}
                          >
                            ⏳ {t.status.upcoming}
                          </span>
                        )}
                        <span className="truncate">{event.copy[lang].title}</span>
                      </div>
                      <div
                        className="text-xs mt-0.5 font-mono tabular-nums"
                        style={{ color: 'var(--g-muted)' }}
                      >
                        {event.timeTbd
                          ? `${inst.localStart.dateStr} · ${t.timeTbdLabel}`
                          : `${inst.localStart.dateStr} ${inst.localStart.timeStr} (${tzOffset})`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg"
                      style={{
                        background: `var(--p-${event.provider}-bg)`,
                        color: `var(--p-${event.provider})`,
                      }}
                    >
                      <EventTypeIcon type={event.eventType} size={12} />
                      <span>{t.eventTypes[event.eventType]}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg"
                      style={{ background: sc.bg, color: sc.fg }}
                    >
                      <DateBehaviorIcon behavior={event.dateBehavior} size={11} />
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
      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs"
        style={{ color: 'var(--g-muted)' }}
      >
        <span className="hidden sm:inline">💡 {t.tzHint}</span>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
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
