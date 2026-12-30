import { useEffect, useMemo, useState } from 'react';
import type { EventType, ProviderId, SupportedLang } from '../data/schema';
import { CalendarPanel } from './components/CalendarPanel';
import { CycleHelperDrawer } from './components/CycleHelperDrawer';
import { HeaderBar } from './components/HeaderBar';
import { StatsAndProviders } from './components/StatsAndProviders';
import { TicketInspector } from './components/TicketInspector';
import { detectDefaultLang, TRANSLATIONS } from './i18n/translations';
import { ALL_EVENTS, computeStats, META, parseYearMonth } from './utils/dataLoader';
import {
  compareYearMonth,
  detectUserTimezone,
  getMonthInstances,
  parseInTimezone,
} from './utils/timezone';

function detectDefaultTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('resetpulse-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
  } catch {
    // ignore
  }
  return 'dark';
}

export default function App() {
  const userTz = useMemo(() => detectUserTimezone(), []);
  const minYm = useMemo(() => parseYearMonth(META.trackingStartMonth), []);

  const initialYm = useMemo(() => {
    const nowLocal = parseInTimezone(new Date().toISOString(), userTz);
    if (compareYearMonth(nowLocal.year, nowLocal.month, minYm.year, minYm.month) < 0) {
      return minYm;
    }
    return { year: nowLocal.year, month: nowLocal.month };
  }, [userTz, minYm]);

  const [mode, setMode] = useState<'light' | 'dark'>(detectDefaultTheme);
  const [lang, setLang] = useState<SupportedLang>(detectDefaultLang);
  const [timezone, setTimezone] = useState<string>(userTz);
  const [year, setYear] = useState<number>(initialYm.year);
  const [month, setMonth] = useState<number>(initialYm.month);
  const [monthNavDir, setMonthNavDir] = useState<'next' | 'prev' | 'none'>('none');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [providerFilter, setProviderFilter] = useState<ProviderId | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<EventType | 'all'>('all');
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    try {
      localStorage.setItem('resetpulse-theme', mode);
    } catch {
      // ignore
    }
  }, [mode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('resetpulse-lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Cumulative stats starting from 2026-12
  const cumulativeStats = useMemo(() => computeStats(ALL_EVENTS), []);

  // All rendered instances for the displayed month in selected timezone
  const monthInstances = useMemo(() => {
    const expanded = getMonthInstances(ALL_EVENTS, year, month, timezone);
    return expanded.filter((inst) => {
      if (providerFilter !== 'all' && inst.event.provider !== providerFilter) return false;
      if (typeFilter !== 'all' && inst.event.eventType !== typeFilter) return false;
      return true;
    });
  }, [year, month, timezone, providerFilter, typeFilter]);

  const selectedInstance = useMemo(() => {
    if (monthInstances.length === 0) return null;
    const exact = monthInstances.find((i) => i.instanceId === selectedInstanceId);
    if (exact) return exact;
    // Prefer a non-recurring event first if available, else the first item
    return monthInstances.find((i) => !i.isRecurrenceOccurrence) || monthInstances[0];
  }, [monthInstances, selectedInstanceId]);

  const sameDayInstances = useMemo(() => {
    if (!selectedInstance) return [];
    return monthInstances.filter(
      (i) => i.localStart.day === selectedInstance.localStart.day,
    );
  }, [monthInstances, selectedInstance]);

  const handleChangeMonth = (delta: number) => {
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    } else if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    }
    if (compareYearMonth(nextYear, nextMonth, minYm.year, minYm.month) < 0) return;
    setMonthNavDir(delta > 0 ? 'next' : 'prev');
    setYear(nextYear);
    setMonth(nextMonth);
  };

  const handleJumpToday = () => {
    setMonthNavDir('none');
    const nowLocal = parseInTimezone(new Date().toISOString(), timezone);
    if (compareYearMonth(nowLocal.year, nowLocal.month, minYm.year, minYm.month) < 0) {
      setYear(minYm.year);
      setMonth(minYm.month);
    } else {
      setYear(nowLocal.year);
      setMonth(nowLocal.month);
    }
  };

  return (
    <div className="glass-app min-h-screen px-2.5 sm:px-6 py-3 sm:py-5" data-mode={mode}>
      <div className="max-w-7xl mx-auto space-y-3 sm:space-y-4">
        <HeaderBar
          mode={mode}
          lang={lang}
          timezone={timezone}
          userTimezone={userTz}
          t={t}
          onToggleMode={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
          onChangeLang={setLang}
          onChangeTimezone={setTimezone}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        {/* Calendar & Ticket Inspector FIRST so both Desktop & H5 Mobile see the reset calendar immediately */}
        <main className="grid grid-cols-1 xl:grid-cols-12 gap-3 sm:gap-4 items-start">
          <CalendarPanel
            lang={lang}
            t={t}
            timezone={timezone}
            year={year}
            month={month}
            monthNavDir={monthNavDir}
            minYear={minYm.year}
            minMonth={minYm.month}
            viewMode={viewMode}
            providerFilter={providerFilter}
            typeFilter={typeFilter}
            stats={cumulativeStats}
            instances={monthInstances}
            selectedInstanceId={selectedInstance?.instanceId ?? ''}
            onChangeMonth={handleChangeMonth}
            onJumpToday={handleJumpToday}
            onChangeView={setViewMode}
            onSelectProvider={setProviderFilter}
            onSelectType={setTypeFilter}
            onSelectInstance={setSelectedInstanceId}
          />

          <TicketInspector
            lang={lang}
            t={t}
            timezone={timezone}
            selected={selectedInstance}
            sameDayInstances={sameDayInstances}
            onSelectInstance={setSelectedInstanceId}
          />
        </main>

        {/* Secondary Overview: Cumulative Stats & Baseline Cycle Cards */}
        <StatsAndProviders
          lang={lang}
          t={t}
          providerFilter={providerFilter}
          stats={cumulativeStats}
          onSelectProvider={setProviderFilter}
        />
      </div>

      <CycleHelperDrawer
        open={drawerOpen}
        lang={lang}
        t={t}
        timezone={timezone}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
