/**
 * Parses a structured GitHub Issue Form submission (ISSUE_BODY env var)
 * into a validated 4-language CalendarEvent and inserts it into data/events/YYYY-MM.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  CalendarEventSchema,
  MonthlyEventsFileSchema,
  type CalendarEvent,
} from '../data/schema.ts';

const ROOT = process.cwd();
const EVENTS_DIR = path.join(ROOT, 'data', 'events');

function parseFormField(body: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = body.match(new RegExp(`###\\s+${escaped}\\s*\\r?\\n([\\s\\S]*?)(?=\\r?\\n###\\s+|$)`, 'i'));
  const val = match?.[1]?.trim() ?? '';
  return val === '_No response_' ? '' : val;
}

async function translateAndStructure(issueBody: string): Promise<CalendarEvent> {
  const prompt = `Convert this GitHub Issue form submission into a single valid JSON object matching the ResetPulse CalendarEvent schema with accurate zh-CN, zh-TW, en, and ja translations.
Return ONLY valid JSON (no markdown fences):
{
  "id": "provider-YYYY-MM-DD-slug",
  "provider": "openai" | "anthropic" | "google",
  "eventType": "quota_reset" | "reset_card" | "multiplier_boost" | "bonus_credit" | "promo_unlock" | "policy_change",
  "dateBehavior": "fixed" | "shifted" | "rolling" | "recurring" | "one_time",
  "trigger": "auto" | "manual",
  "verification": "official" | "community",
  "startAtUtc": "ISO-8601 UTC datetime",
  "endAtUtc": null,
  "expiresAtUtc": "ISO-8601 UTC datetime or null",
  "plans": ["string"],
  "benefitValue": "string or null",
  "consumptionOrder": "prioritize_bonus" | "after_base" | "replaces_current" | "not_applicable",
  "recurrence": null,
  "sources": ["url"],
  "copy": {
    "zh-CN": { "title": "...", "summary": "...", "shiftNote": "..." },
    "zh-TW": { "title": "...", "summary": "...", "shiftNote": "..." },
    "en": { "title": "...", "summary": "...", "shiftNote": "..." },
    "ja": { "title": "...", "summary": "...", "shiftNote": "..." }
  }
}

Issue Body:
${issueBody}`;

  let raw = '';
  if (process.env.GEMINI_API_KEY) {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      contents: prompt,
      config: { temperature: 0.1, responseMimeType: 'application/json' },
    });
    raw = res.text ?? '';
  } else if (process.env.GITHUB_TOKEN) {
    const res = await fetch('https://models.github.ai/inference/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.GITHUB_MODELS_MODEL || 'openai/gpt-4o-mini',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Return strictly valid JSON with no markdown fences.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`GitHub Models HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    raw = data.choices?.[0]?.message?.content ?? '';
  } else {
    // Deterministic fallback when running offline without tokens
    const provider = (parseFormField(issueBody, 'Provider') || 'openai').toLowerCase();
    const startRaw = parseFormField(issueBody, 'Start Time (UTC)') || new Date().toISOString();
    const title = parseFormField(issueBody, 'Title') || 'Quota Reset Event';
    const summary = parseFormField(issueBody, 'Summary & Details') || title;
    const source = parseFormField(issueBody, 'Source URL') || 'https://github.com';
    const slug = `${provider}-${startRaw.slice(0, 10)}-issue-${Date.now().toString(36)}`;
    return CalendarEventSchema.parse({
      id: slug,
      provider,
      eventType: parseFormField(issueBody, 'Event Type') || 'quota_reset',
      dateBehavior: parseFormField(issueBody, 'Reset Date Behavior') || 'fixed',
      trigger: parseFormField(issueBody, 'Activation') || 'auto',
      verification: 'community',
      startAtUtc: new Date(startRaw).toISOString(),
      endAtUtc: null,
      expiresAtUtc: null,
      plans: (parseFormField(issueBody, 'Eligible Plans') || 'All Paid Plans')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      benefitValue: parseFormField(issueBody, 'Benefit Value') || null,
      consumptionOrder: 'replaces_current',
      recurrence: null,
      sources: [source],
      copy: {
        'zh-CN': { title, summary, shiftNote: summary },
        'zh-TW': { title, summary, shiftNote: summary },
        en: { title, summary, shiftNote: summary },
        ja: { title, summary, shiftNote: summary },
      },
    });
  }

  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  return CalendarEventSchema.parse(JSON.parse(cleaned));
}

async function main(): Promise<void> {
  const issueBody = process.env.ISSUE_BODY;
  if (!issueBody) {
    console.error('❌ ISSUE_BODY environment variable is required.');
    process.exit(1);
  }

  const ev = await translateAndStructure(issueBody);
  const ym = ev.startAtUtc.slice(0, 7);
  const filePath = path.join(EVENTS_DIR, `${ym}.json`);

  let events: CalendarEvent[] = [];
  if (fs.existsSync(filePath)) {
    const existing = MonthlyEventsFileSchema.parse(
      JSON.parse(fs.readFileSync(filePath, 'utf-8')),
    );
    events = existing.events.filter((x) => x.id !== ev.id);
  }
  events.push(ev);
  events.sort((a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime());

  fs.writeFileSync(filePath, JSON.stringify({ month: ym, events }, null, 2) + '\n', 'utf-8');
  console.log(`✅ Inserted event "${ev.id}" into data/events/${ym}.json`);
}

main().catch((err) => {
  console.error('❌ Failed to parse issue submission:', err);
  process.exit(1);
});
