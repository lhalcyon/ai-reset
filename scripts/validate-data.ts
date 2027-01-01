import fs from 'node:fs';
import path from 'node:path';
import {
  MetaSchema,
  MonthlyEventsFileSchema,
  ProvidersFileSchema,
} from '../data/schema.ts';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
const EVENTS_DIR = path.join(DATA_DIR, 'events');

function readJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function main(): void {
  let hasErrors = false;

  // 1. Validate meta.json
  const metaResult = MetaSchema.safeParse(readJson(path.join(DATA_DIR, 'meta.json')));
  if (!metaResult.success) {
    console.error('❌ data/meta.json validation failed:', metaResult.error.format());
    hasErrors = true;
  }
  const trackingStartMonth = metaResult.success ? metaResult.data.trackingStartMonth : '2026-12';

  // 2. Validate providers.json
  const providersResult = ProvidersFileSchema.safeParse(
    readJson(path.join(DATA_DIR, 'providers.json')),
  );
  if (!providersResult.success) {
    console.error('❌ data/providers.json validation failed:', providersResult.error.format());
    hasErrors = true;
  }

  // 3. Validate all monthly event files
  if (!fs.existsSync(EVENTS_DIR)) {
    console.error('❌ data/events directory is missing');
    process.exit(1);
  }

  const files = fs
    .readdirSync(EVENTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const seenEventIds = new Set<string>();
  let totalEvents = 0;

  for (const file of files) {
    const fullPath = path.join(EVENTS_DIR, file);
    const parsed = MonthlyEventsFileSchema.safeParse(readJson(fullPath));
    if (!parsed.success) {
      console.error(`❌ data/events/${file} validation failed:`, parsed.error.format());
      hasErrors = true;
      continue;
    }

    const expectedMonth = file.replace(/\.json$/, '');
    if (parsed.data.month !== expectedMonth) {
      console.error(
        `❌ data/events/${file}: month field "${parsed.data.month}" does not match filename "${expectedMonth}"`,
      );
      hasErrors = true;
    }

    if (parsed.data.month < trackingStartMonth) {
      console.error(
        `❌ data/events/${file}: month "${parsed.data.month}" precedes trackingStartMonth "${trackingStartMonth}"`,
      );
      hasErrors = true;
    }

    for (const ev of parsed.data.events) {
      if (seenEventIds.has(ev.id)) {
        console.error(`❌ Duplicate event id "${ev.id}" found in data/events/${file}`);
        hasErrors = true;
      }
      const eventMonth = ev.startAtUtc.slice(0, 7);
      if (eventMonth !== parsed.data.month) {
        console.error(
          `❌ Event "${ev.id}" in data/events/${file} has startAtUtc "${ev.startAtUtc}" (month "${eventMonth}") which does not match file month "${parsed.data.month}"`,
        );
        hasErrors = true;
      }
      seenEventIds.add(ev.id);
      totalEvents += 1;
    }
  }

  if (hasErrors) {
    process.exit(1);
  }

  console.log(
    `✅ Validated meta.json, providers.json, and ${files.length} monthly file(s) (${totalEvents} events since ${trackingStartMonth}).`,
  );
}

main();
