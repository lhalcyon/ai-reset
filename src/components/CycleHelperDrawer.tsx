import { useEffect, useState } from 'react';
import type { ProviderId, SupportedLang } from '../../data/schema';
import type { UITranslations } from '../i18n/translations';
import { PROVIDERS } from '../utils/dataLoader';
import { getTzOffsetLabel, parseInTimezone } from '../utils/timezone';
import { DateBehaviorIcon, getBehaviorColorVars, ProviderLogo } from './Icons';

interface CycleHelperDrawerProps {
  open: boolean;
  lang: SupportedLang;
  t: UITranslations;
  timezone: string;
  onClose: () => void;
}

interface CalcConfig {
  provider: ProviderId;
  mode: 'rolling' | 'monthly';
  lastTriggerLocal: string; // yyyy-MM-ddTHH:mm
  cycleHours: number;
  billingDay: number;
}

function getDefaultLocalInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function loadSavedCalc(): CalcConfig {
  try {
    const raw = localStorage.getItem('resetpulse-calc');
    if (raw) return JSON.parse(raw) as CalcConfig;
  } catch {
    // ignore storage errors
  }
  return {
    provider: 'anthropic',
    mode: 'rolling',
    lastTriggerLocal: getDefaultLocalInput(),
    cycleHours: 5,
    billingDay: 1,
  };
}

export function CycleHelperDrawer({
  open,
  lang,
  t,
  timezone,
  onClose,
}: CycleHelperDrawerProps) {
  const [tab, setTab] = useState<'rules' | 'calc'>('rules');
  const [calc, setCalc] = useState<CalcConfig>(loadSavedCalc);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    try {
      localStorage.setItem('resetpulse-calc', JSON.stringify(calc));
    } catch {
      // ignore
    }
  }, [calc]);

  useEffect(() => {
    if (!open || tab !== 'calc') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, tab]);

  if (!open) return null;

  const tzOffset = getTzOffsetLabel(timezone);

  // Calculate next reset target Date
  let nextResetDate: Date;
  if (calc.mode === 'rolling') {
    const base = new Date(calc.lastTriggerLocal);
    const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
    nextResetDate = new Date(validBase.getTime() + calc.cycleHours * 3600 * 1000);
  } else {
    const now = new Date(nowMs);
    const candidate = new Date(now.getFullYear(), now.getMonth(), calc.billingDay, 0, 0, 0);
    if (candidate.getTime() <= nowMs) {
      candidate.setMonth(candidate.getMonth() + 1);
    }
    nextResetDate = candidate;
  }

  const diffMs = nextResetDate.getTime() - nowMs;
  const formattedTarget = parseInTimezone(nextResetDate.toISOString(), timezone);

  const formatCountdown = (ms: number): string => {
    if (ms <= 0) return t.drawer.calcReady;
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return days > 0
      ? `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`
      : `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  };

  return (
    <div
      className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ background: 'rgba(2, 6, 23, 0.55)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="anim-drawer-in glass-panel rounded-2xl w-full max-w-2xl max-h-[86vh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 pb-3"
          style={{ borderBottom: '1px solid var(--g-border-soft)' }}
        >
          <h2 className="text-base font-bold">{t.drawer.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
          >
            ✕ {t.drawer.close}
          </button>
        </div>

        {/* Tabs */}
        <div
          className="inline-flex rounded-xl p-1"
          style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
        >
          <button
            type="button"
            onClick={() => setTab('rules')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              background: tab === 'rules' ? 'var(--g-card-solid)' : 'transparent',
              color: tab === 'rules' ? 'var(--g-text)' : 'var(--g-muted)',
            }}
          >
            {t.drawer.tabRules}
          </button>
          <button
            type="button"
            onClick={() => setTab('calc')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              background: tab === 'calc' ? 'var(--g-card-solid)' : 'transparent',
              color: tab === 'calc' ? 'var(--g-text)' : 'var(--g-muted)',
            }}
          >
            {t.drawer.tabCalc}
          </button>
        </div>

        {tab === 'rules' ? (
          <div className="space-y-3">
            {PROVIDERS.map((p) => (
              <div
                key={p.id}
                className="rounded-xl p-4 space-y-2.5"
                style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm" style={{ color: `var(--p-${p.id})` }}>
                    <ProviderLogo provider={p.id} size={18} />
                    <span>{p.name}</span>
                  </div>
                  <a
                    href={p.officialStatusUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-mono hover:underline"
                    style={{ color: 'var(--g-muted)' }}
                  >
                    Status ↗
                  </a>
                </div>
                <div className="space-y-2">
                  {p.plans.map((plan) => {
                    const sc = getBehaviorColorVars(plan.defaultBehavior);
                    return (
                      <div
                        key={plan.plan}
                        className="rounded-lg p-3 space-y-1 text-xs"
                        style={{ background: 'var(--g-card-solid)', border: '1px solid var(--g-border-soft)' }}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-bold">{plan.plan}</span>
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold"
                            style={{ background: sc.bg, color: sc.fg }}
                          >
                            <DateBehaviorIcon behavior={plan.defaultBehavior} size={11} />
                            <span>{t.shiftShort[plan.defaultBehavior]}</span>
                          </span>
                        </div>
                        <p className="leading-relaxed" style={{ color: 'var(--g-text-2)' }}>
                          {plan.ruleSummary[lang]}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* ICS Feed Box */}
            <div
              className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border-soft)' }}
            >
              <div>
                <div className="font-bold">{t.drawer.icsTitle}</div>
                <div className="mt-0.5" style={{ color: 'var(--g-muted)' }}>
                  {t.drawer.icsDesc}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <a
                  href="./calendar.ics"
                  download="ai-reset-calendar.ics"
                  className="px-3 py-1.5 rounded-lg font-semibold"
                  style={{ background: 'var(--p-google-bg)', color: 'var(--p-google)' }}
                >
                  📅 {t.drawer.icsAll}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="font-semibold block" style={{ color: 'var(--g-muted)' }}>
                  {t.drawer.calcProvider}
                </span>
                <select
                  value={calc.provider}
                  onChange={(e) => setCalc({ ...calc, provider: e.target.value as ProviderId })}
                  className="w-full px-3 py-2 rounded-xl outline-none"
                  style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)', color: 'var(--g-text)' }}
                >
                  {PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="font-semibold block" style={{ color: 'var(--g-muted)' }}>
                  {t.drawer.calcMode}
                </span>
                <select
                  value={calc.mode}
                  onChange={(e) => setCalc({ ...calc, mode: e.target.value as 'rolling' | 'monthly' })}
                  className="w-full px-3 py-2 rounded-xl outline-none"
                  style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)', color: 'var(--g-text)' }}
                >
                  <option value="rolling">{t.drawer.calcRolling}</option>
                  <option value="monthly">{t.drawer.calcMonthly}</option>
                </select>
              </label>

              {calc.mode === 'rolling' ? (
                <>
                  <label className="space-y-1.5">
                    <span className="font-semibold block" style={{ color: 'var(--g-muted)' }}>
                      {t.drawer.calcLastTrigger}
                    </span>
                    <input
                      type="datetime-local"
                      value={calc.lastTriggerLocal}
                      onChange={(e) => setCalc({ ...calc, lastTriggerLocal: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl outline-none font-mono"
                      style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)', color: 'var(--g-text)' }}
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="font-semibold block" style={{ color: 'var(--g-muted)' }}>
                      {t.drawer.calcCycleHours}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[3, 5, 24, 168].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setCalc({ ...calc, cycleHours: h })}
                          className="px-2.5 py-2 rounded-xl font-mono font-bold cursor-pointer"
                          style={{
                            background: calc.cycleHours === h ? `var(--p-${calc.provider}-bg)` : 'var(--g-card-sub)',
                            color: calc.cycleHours === h ? `var(--p-${calc.provider})` : 'var(--g-text)',
                            border: `1px solid ${calc.cycleHours === h ? `var(--p-${calc.provider})` : 'var(--g-border)'}`,
                          }}
                        >
                          {h === 168 ? '7d' : `${h}h`}
                        </button>
                      ))}
                    </div>
                  </label>
                </>
              ) : (
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="font-semibold block" style={{ color: 'var(--g-muted)' }}>
                    {t.drawer.calcBillingDay}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={calc.billingDay}
                    onChange={(e) =>
                      setCalc({
                        ...calc,
                        billingDay: Math.min(28, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-32 px-3 py-2 rounded-xl outline-none font-mono"
                    style={{ background: 'var(--g-card-sub)', border: '1px solid var(--g-border)', color: 'var(--g-text)' }}
                  />
                </label>
              )}
            </div>

            {/* Live Countdown Readout */}
            <div
              className="rounded-2xl p-4 space-y-2"
              style={{
                background: `var(--p-${calc.provider}-bg)`,
                border: `1px solid var(--p-${calc.provider}-border)`,
              }}
            >
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--g-text-2)' }}>{t.drawer.calcNextReset}</span>
                <span className="font-mono font-bold tabular-nums">
                  {formattedTarget.dateStr} {formattedTarget.timeStr} ({tzOffset})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--g-text-2)' }}>{t.drawer.calcCountdown}</span>
                <span
                  className="font-mono text-lg font-bold tabular-nums"
                  style={{ color: `var(--p-${calc.provider})` }}
                >
                  {formatCountdown(diffMs)}
                </span>
              </div>
            </div>

            <p style={{ color: 'var(--g-muted)' }}>🔒 {t.drawer.calcNote}</p>
          </div>
        )}
      </div>
    </div>
  );
}
