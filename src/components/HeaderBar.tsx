import type { SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { LANG_OPTIONS } from '../i18n/translations';
import { META } from '../utils/dataLoader';
import { getTimezonePresets, getTzOffsetLabel, parseInTimezone } from '../utils/timezone';

interface HeaderBarProps {
  mode: 'light' | 'dark';
  lang: SupportedLang;
  timezone: string;
  userTimezone: string;
  t: UITranslations;
  onToggleMode: () => void;
  onChangeLang: (lang: SupportedLang) => void;
  onChangeTimezone: (tz: string) => void;
  onOpenDrawer: () => void;
}

export function HeaderBar({
  mode,
  lang,
  timezone,
  userTimezone,
  t,
  onToggleMode,
  onChangeLang,
  onChangeTimezone,
  onOpenDrawer,
}: HeaderBarProps) {
  const presets = getTimezonePresets(userTimezone);
  const lastSyncLocal = parseInTimezone(META.lastSyncedAtUtc, timezone);
  const shortTzOffset = getTzOffsetLabel(timezone);

  return (
    <header className="glass-panel rounded-2xl px-3 sm:px-4 py-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      {/* Row 1: Brand + Compact Mobile Quick Controls */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
            style={{ background: 'linear-gradient(135deg, #0D946E 0%, #2563EB 52%, #EA580C 100%)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="17" rx="3" stroke="currentColor" strokeWidth="2.2" />
              <path d="M8 2v4M16 2v4M3 10h18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M9.5 15.5l1.7 1.7 3.5-3.7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold tracking-tight leading-none">ResetPulse</h1>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1.5 leading-none"
                style={{ background: 'var(--p-openai-bg)', color: 'var(--p-openai)' }}
                title={`${t.lastSyncedLabel}: ${lastSyncLocal.dateStr} ${lastSyncLocal.timeStr}`}
              >
                <span className="radar-dot" aria-hidden="true" />
                <span className="hidden md:inline">{t.hourlyBadge(META.syncIntervalHours)}</span>
                <span className="md:hidden">{META.syncIntervalHours}h</span>
              </span>
            </div>
            <p className="text-xs truncate mt-0.5 hidden sm:block" style={{ color: 'var(--g-muted)' }}>
              {t.brandSub} · {t.trackingSince(META.trackingStartMonth)}
            </p>
          </div>
        </div>

        {/* Mobile-only compact icon actions (right side of row 1) */}
        <div className="flex sm:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
            style={{
              background: 'var(--g-card-sub)',
              border: '1px solid var(--g-border)',
              color: 'var(--g-text)',
            }}
            title={t.labels.rulesAndCalc}
            aria-label={t.labels.rulesAndCalc}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 3" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onToggleMode}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-sm cursor-pointer active:scale-95 transition-transform"
            style={{
              background: 'var(--g-card-sub)',
              border: '1px solid var(--g-border)',
              color: 'var(--g-text)',
            }}
            title={mode === 'dark' ? t.labels.dayMode : t.labels.nightMode}
            aria-label="Toggle theme"
          >
            <span key={mode} className="anim-theme-icon">{mode === 'dark' ? '☀️' : '🌙'}</span>
          </button>
        </div>
      </div>

      {/* Controls Strip: Single compact row on mobile (TZ + Lang), full inline controls on desktop */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
        {/* Desktop Rules & Countdown Button */}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85 shrink-0"
          style={{
            background: 'var(--g-card-sub)',
            border: '1px solid var(--g-border)',
            color: 'var(--g-text)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 3" />
          </svg>
          <span className="hidden lg:inline">{t.labels.rulesAndCalc}</span>
        </button>

        {/* Timezone Selector (flex-1 on mobile so it fits neatly alongside Lang) */}
        <label
          className="inline-flex items-center gap-1 px-2 py-1 sm:py-1.5 rounded-xl text-xs font-medium flex-1 sm:flex-none min-w-0"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)' }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" style={{ color: 'var(--g-muted)' }}>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <select
            aria-label="Timezone"
            value={timezone}
            onChange={(e) => onChangeTimezone(e.target.value)}
            className="bg-transparent outline-none cursor-pointer text-xs font-medium w-full sm:max-w-[175px] truncate"
            style={{ color: 'var(--g-text)' }}
          >
            {presets.map((tz) => {
              const offset = getTzOffsetLabel(tz.id);
              const label = tz.isLocal
                ? `${t.tzLocalPrefix} (${offset})`
                : `${offset} · ${tz.id.split('/').pop()?.replace('_', ' ')}`;
              return (
                <option key={tz.id} value={tz.id}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>

        {/* 4-Language Selector */}
        <label
          className="inline-flex items-center gap-1 px-2 py-1 sm:py-1.5 rounded-xl text-xs font-medium shrink-0"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)' }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" style={{ color: 'var(--g-muted)' }}>
            <circle cx="12" cy="12" r="9" />
            <path d="M3.6 9h16.8M3.6 15h16.8M11.5 3a17 17 0 0 0 0 18M12.5 3a17 17 0 0 1 0 18" />
          </svg>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as SupportedLang)}
            className="bg-transparent outline-none cursor-pointer text-xs font-semibold"
            style={{ color: 'var(--g-text)' }}
          >
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Desktop Day / Night Toggle */}
        <button
          type="button"
          onClick={onToggleMode}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all hover:opacity-85 active:scale-95 shrink-0"
          style={{
            background: 'var(--g-card-sub)',
            border: '1px solid var(--g-border)',
            color: 'var(--g-text)',
          }}
          title={shortTzOffset}
        >
          <span key={mode} className="anim-theme-icon">{mode === 'dark' ? '☀️' : '🌙'}</span>
          <span>{mode === 'dark' ? t.labels.dayMode : t.labels.nightMode}</span>
        </button>
      </div>
    </header>
  );
}
