import fs from 'node:fs';
import path from 'node:path';
import type { CalendarEvent, ProviderId } from '../data/schema.ts';
import { MonthlyEventsFileSchema } from '../data/schema.ts';

const ROOT = process.cwd();
const EVENTS_DIR = path.join(ROOT, 'data', 'events');
const PUBLIC_DIR = path.join(ROOT, 'public');

const PROVIDER_NAMES: Record<ProviderId, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
};

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}` +
    `${pad(d.getUTCMonth() + 1)}` +
    `${pad(d.getUTCDate())}T` +
    `${pad(d.getUTCHours())}` +
    `${pad(d.getUTCMinutes())}` +
    `${pad(d.getUTCSeconds())}Z`
  );
}

function formatIcsDateOnly(iso: string, addDays = 0): string {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + addDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildIcs(events: CalendarEvent[], calName: string): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ResetPulse//AI Big-3 Reset Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    'X-WR-TIMEZONE:UTC',
  ];

  const dtstamp = formatIcsUtc(new Date().toISOString());

  for (const ev of events) {
    const isUpcoming = ev.status === 'upcoming';
    const upcomingPrefix = isUpcoming ? '[Upcoming] ' : '';
    const summary = `${upcomingPrefix}[${PROVIDER_NAMES[ev.provider]}] ${ev.copy['zh-CN'].title} / ${ev.copy.en.title}`;
    const descParts = [
      ev.timeTbd ? 'Time TBD (will auto-update once exact time lands) / 具体时间待定' : '',
      ev.copy['zh-CN'].summary,
      ev.copy['zh-CN'].shiftNote,
      '---',
      ev.copy.en.summary,
      ev.copy.en.shiftNote,
      `Plans: ${ev.plans.join(', ')}`,
      ev.benefitValue ? `Benefit: ${ev.benefitValue}` : '',
      ev.sources[0] ? `Source: ${ev.sources[0]}` : '',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@resetpulse.github.io`);
    lines.push(`DTSTAMP:${dtstamp}`);

    if (ev.timeTbd) {
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(ev.startAtUtc, 0)}`);
      lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(ev.startAtUtc, 1)}`);
    } else {
      const startUtc = formatIcsUtc(ev.startAtUtc);
      const hasRecurrence = Boolean(
        ev.recurrence && ev.recurrence.frequency === 'weekly' && ev.recurrence.byWeekday?.length,
      );
      const endDate = hasRecurrence
        ? new Date(new Date(ev.startAtUtc).getTime() + 24 * 60 * 60 * 1000)
        : ev.endAtUtc
          ? new Date(ev.endAtUtc)
          : new Date(new Date(ev.startAtUtc).getTime() + 60 * 60 * 1000);
      const endUtc = formatIcsUtc(endDate.toISOString());
      lines.push(`DTSTART:${startUtc}`);
      lines.push(`DTEND:${endUtc}`);
    }

    if (ev.recurrence && ev.recurrence.frequency === 'weekly' && ev.recurrence.byWeekday?.length) {
      const byDay = ev.recurrence.byWeekday.map((d) => ICS_WEEKDAYS[d]).join(',');
      const until = ev.recurrence.untilUtc ? `;UNTIL=${formatIcsUtc(ev.recurrence.untilUtc)}` : '';
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}${until}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    if (ev.sources[0]) {
      lines.push(`URL:${ev.sources[0]}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

function main(): void {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  const files = fs
    .readdirSync(EVENTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const allEvents: CalendarEvent[] = [];
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(EVENTS_DIR, file), 'utf-8'));
    const parsed = MonthlyEventsFileSchema.parse(raw);
    allEvents.push(...parsed.events);
  }

  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'calendar.ics'),
    buildIcs(allEvents, 'ResetPulse — AI Big-3 Reset Calendar'),
    'utf-8',
  );

  for (const provider of ['openai', 'anthropic', 'google'] as ProviderId[]) {
    const subset = allEvents.filter((e) => e.provider === provider);
    fs.writeFileSync(
      path.join(PUBLIC_DIR, `calendar-${provider}.ics`),
      buildIcs(subset, `ResetPulse — ${PROVIDER_NAMES[provider]} Reset Calendar`),
      'utf-8',
    );
  }

  console.log(`✅ Generated public/calendar.ics and 3 per-provider .ics feeds (${allEvents.length} events).`);
}

main();
