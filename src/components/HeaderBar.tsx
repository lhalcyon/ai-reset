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

  return (
    <header className="glass-panel rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      {/* Brand + Cloud Sync Status */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
          style={{ background: 'linear-gradient(135deg, #0D946E 0%, #2563EB 52%, #EA580C 100%)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="3" stroke="currentColor" strokeWidth="2" />
            <path d="M8 2v4M16 2v4M3 10h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M9.5 15.5l1.7 1.7 3.5-3.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-bold tracking-tight">ResetPulse</h1>
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1"
              style={{ background: 'var(--p-openai-bg)', color: 'var(--p-openai)' }}
              title={`${t.lastSyncedLabel}: ${lastSyncLocal.dateStr} ${lastSyncLocal.timeStr}`}
            >
              <span>●</span>
              <span>{t.hourlyBadge(META.syncIntervalHours)}</span>
            </span>
          </div>
          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--g-muted)' }}>
            {t.brandSub} · {t.trackingSince(META.trackingStartMonth)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Rules & Personal Countdown Button */}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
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
          <span>{t.labels.rulesAndCalc}</span>
        </button>

        {/* Timezone Selector */}
        <label
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--g-muted)' }}>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <select
            aria-label="Timezone"
            value={timezone}
            onChange={(e) => onChangeTimezone(e.target.value)}
            className="bg-transparent outline-none cursor-pointer text-xs font-medium max-w-[190px]"
            style={{ color: 'var(--g-text)' }}
          >
            {presets.map((tz) => {
              const offset = getTzOffsetLabel(tz.id);
              const label = tz.isLocal
                ? `${t.tzLocalPrefix} (${offset} · ${tz.id})`
                : `${offset} · ${tz.id}`;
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--g-muted)' }}>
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

        {/* Day / Night Toggle */}
        <button
          type="button"
          onClick={onToggleMode}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
          style={{
            background: 'var(--g-card-sub)',
            border: '1px solid var(--g-border)',
            color: 'var(--g-text)',
          }}
        >
          <span>{mode === 'dark' ? '☀️' : '🌙'}</span>
          <span>{mode === 'dark' ? t.labels.dayMode : t.labels.nightMode}</span>
        </button>
      </div>
    </header>
  );
}
