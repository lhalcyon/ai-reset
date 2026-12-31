import type { CalendarEvent, SupportedLang } from '../../data/schema';

export interface LocalizedTimestamp {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0=Sun..6=Sat
  dateStr: string;
  timeStr: string;
}

export interface RenderedEventInstance {
  instanceId: string;
  event: CalendarEvent;
  localStart: LocalizedTimestamp;
  utcStart: LocalizedTimestamp;
  localExpires: LocalizedTimestamp | null;
  isRecurrenceOccurrence: boolean;
}

export function detectUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  } catch {
    return 'Asia/Shanghai';
  }
}

export function getTimezonePresets(userTz: string): Array<{ id: string; isLocal?: boolean }> {
  const base = [
    { id: userTz, isLocal: true },
    { id: 'UTC' },
    { id: 'Asia/Shanghai' },
    { id: 'Asia/Tokyo' },
    { id: 'Asia/Singapore' },
    { id: 'America/Los_Angeles' },
    { id: 'America/New_York' },
    { id: 'Europe/London' },
    { id: 'Europe/Berlin' },
  ];
  return base.filter((tz, idx, arr) => arr.findIndex((x) => x.id === tz.id) === idx);
}

export function getTzOffsetLabel(tz: string, refDate: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    }).formatToParts(refDate);
    const val = parts.find((p) => p.type === 'timeZoneName')?.value || tz;
    return val.replace('GMT', 'UTC');
  } catch {
    return tz;
  }
}

export function parseInTimezone(isoUtc: string, tz: string): LocalizedTimestamp {
  const date = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const hour = get('hour') === '24' ? '00' : get('hour');
  const minute = get('minute');
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = weekdayMap[get('weekday')] ?? new Date(year, month - 1, day).getDay();

  return {
    year,
    month,
    day,
    weekday,
    dateStr: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    timeStr: `${hour}:${minute}`,
  };
}

export function formatMonthTitle(year: number, month: number, lang: SupportedLang): string {
  if (lang === 'zh-CN' || lang === 'zh-TW') {
    return `${year} 年 ${month} 月`;
  }
  if (lang === 'ja') {
    return `${year}年 ${month}月`;
  }
  const d = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function buildMonthGrid(year: number, month: number): Array<{ day: number | null }> {
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<{ day: number | null }> = [];
  for (let i = 0; i < firstDayWeekday; i++) {
    cells.push({ day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d });
  }
  const totalRows = Math.ceil(cells.length / 7);
  while (cells.length < totalRows * 7) {
    cells.push({ day: null });
  }
  return cells;
}

/**
 * Expands events (including recurring perks like weekend 2x multipliers)
 * into concrete day instances for a specific displayed (year, month) in the user's selected timezone.
 */
export function getMonthInstances(
  events: CalendarEvent[],
  year: number,
  month: number,
  tz: string,
): RenderedEventInstance[] {
  const instances: RenderedEventInstance[] = [];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  for (const ev of events) {
    const utcStart = parseInTimezone(ev.startAtUtc, 'UTC');
    const parsedLocal = parseInTimezone(ev.startAtUtc, tz);
    // Convert calendar day to the user's selected timezone even when exact clock time is TBD
    const localStart = ev.timeTbd ? { ...parsedLocal, timeStr: 'TBD' } : parsedLocal;
    const localExpires = ev.expiresAtUtc ? parseInTimezone(ev.expiresAtUtc, tz) : null;

    if (ev.recurrence && ev.recurrence.frequency === 'weekly' && ev.recurrence.byWeekday?.length) {
      const startMs = new Date(ev.startAtUtc).getTime();
      const untilMs = ev.recurrence.untilUtc
        ? new Date(ev.recurrence.untilUtc).getTime()
        : ev.endAtUtc
          ? new Date(ev.endAtUtc).getTime()
          : Number.POSITIVE_INFINITY;

      for (let d = 1; d <= daysInMonth; d++) {
        const probeDate = new Date(Date.UTC(year, month - 1, d, 12, 0, 0));
        const wd = probeDate.getUTCDay();
        if (!ev.recurrence.byWeekday.includes(wd)) continue;

        const dayStartMs = new Date(Date.UTC(year, month - 1, d, 0, 0, 0)).getTime();
        const dayEndMs = new Date(Date.UTC(year, month - 1, d, 23, 59, 59)).getTime();
        if (dayEndMs < startMs || dayStartMs > untilMs) continue;

        instances.push({
          instanceId: `${ev.id}@${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          event: ev,
          localStart: {
            year,
            month,
            day: d,
            weekday: wd,
            dateStr: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
            timeStr: localStart.timeStr,
          },
          utcStart,
          localExpires,
          isRecurrenceOccurrence: true,
        });
      }
    } else if (localStart.year === year && localStart.month === month) {
      instances.push({
        instanceId: ev.id,
        event: ev,
        localStart,
        utcStart,
        localExpires,
        isRecurrenceOccurrence: false,
      });
    }
  }

  return instances.sort((a, b) => {
    if (a.localStart.day !== b.localStart.day) return a.localStart.day - b.localStart.day;
    return a.localStart.timeStr.localeCompare(b.localStart.timeStr);
  });
}

export function compareYearMonth(aYear: number, aMonth: number, bYear: number, bMonth: number): number {
  if (aYear !== bYear) return aYear - bYear;
  return aMonth - bMonth;
}
