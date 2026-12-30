/**
 * Hourly Zero-Cost Cloud Radar for AI Big-3 Reset & Perk Calendar
 *
 * Supported AI Extraction Engines (auto-detected):
 *  1. GEMINI_API_KEY -> Gemini API (Free Tier or Paid Tier; set ENABLE_GEMINI_SEARCH=true for Google Search Grounding)
 *  2. GITHUB_TOKEN   -> GitHub Models Free Tier (Plan A-2: $0, zero external API keys!)
 *
 * When no relevant candidate items pass local keyword pre-filtering, exits early with 0 LLM calls.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  CalendarEventSchema,
  MonthlyEventsFileSchema,
  type CalendarEvent,
  type MetaInfo,
  type ProviderId,
} from '../data/schema.ts';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
const EVENTS_DIR = path.join(DATA_DIR, 'events');
const CACHE_PATH = path.join(DATA_DIR, 'seen_cache.json');
const META_PATH = path.join(DATA_DIR, 'meta.json');

interface RawFeedItem {
  idHash: string;
  providerHint: ProviderId | 'unknown';
  sourceType: 'official' | 'community';
  sourceName: string;
  title: string;
  snippet: string;
  url: string;
  publishedAtUtc: string;
}

interface SeenCache {
  updatedAtUtc: string;
  seenIds: string[];
}

const TRACKING_START_UTC = new Date('2026-12-01T00:00:00Z').getTime();

// Fast free local keyword filter — avoids wasting any LLM quota on unrelated AI news
const RELEVANT_REGEX =
  /\b(quota|reset|rate[\s-]?limit|usage[\s-]?limit|reset\s*card|reset\s*pass|voucher|2x|3x|double\s*(quota|limit|usage)|off[\s-]?peak|weekend\s*(bonus|boost|2x)|bonus\s*credit|free\s*credit|extra\s*usage|rolling\s*window|5[\s-]?hour|weekly\s*(limit|cap|reset)|billing\s*cycle|zero[\s-]?burn)\b|(重置|重置卡|额度|配额|翻倍|多倍|双倍|赠金|顺延|滑动窗口|非高峰)/i;

const PROVIDER_REGEX = /\b(openai|chatgpt|codex|anthropic|claude|google|gemini|antigravity|ai\s*studio)\b/i;

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

function loadCache(): SeenCache {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf-8')) as SeenCache;
  } catch {
    return { updatedAtUtc: new Date().toISOString(), seenIds: [] };
  }
}

function saveCache(cache: SeenCache): void {
  const trimmed: SeenCache = {
    updatedAtUtc: new Date().toISOString(),
    seenIds: cache.seenIds.slice(-2000),
  };
  fs.writeFileSync(CACHE_PATH, JSON.stringify(trimmed, null, 2) + '\n', 'utf-8');
}

async function fetchJsonSafe<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'ResetPulse-Calendar-Bot/1.0 (+https://github.com)',
        Accept: 'application/json',
        ...headers,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchTextSafe(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ResetPulse-Calendar-Bot/1.0 (+https://github.com)' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function stripXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(
  xml: string,
  providerHint: ProviderId,
  sourceName: string,
): RawFeedItem[] {
  const items: RawFeedItem[] = [];
  const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    const title = stripXml(block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    const link = stripXml(block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '');
    const desc = stripXml(block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i)?.[1] ?? '');
    const pubDateRaw = stripXml(block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '');
    const published = pubDateRaw && !Number.isNaN(Date.parse(pubDateRaw))
      ? new Date(pubDateRaw).toISOString()
      : new Date().toISOString();
    if (!title || !link) continue;
    items.push({
      idHash: sha256(`${sourceName}:${link}`),
      providerHint,
      sourceType: 'official',
      sourceName,
      title,
      snippet: desc.slice(0, 600),
      url: link,
      publishedAtUtc: published,
    });
  }
  return items.slice(0, 20);
}

async function fetchStatusPage(
  url: string,
  provider: ProviderId,
  sourceName: string,
): Promise<RawFeedItem[]> {
  type StatusPayload = {
    incidents?: Array<{
      id: string;
      name: string;
      shortlink?: string;
      created_at?: string;
      incident_updates?: Array<{ body?: string }>;
    }>;
  };
  const data = await fetchJsonSafe<StatusPayload>(url);
  if (!data?.incidents) return [];
  return data.incidents.slice(0, 10).map((inc) => ({
    idHash: sha256(`${sourceName}:${inc.id}`),
    providerHint: provider,
    sourceType: 'official',
    sourceName,
    title: inc.name,
    snippet: (inc.incident_updates?.[0]?.body ?? '').slice(0, 600),
    url: inc.shortlink || url.replace('/api/v2/incidents.json', ''),
    publishedAtUtc: inc.created_at ? new Date(inc.created_at).toISOString() : new Date().toISOString(),
  }));
}

async function fetchGithubReleases(
  repo: string,
  provider: ProviderId,
): Promise<RawFeedItem[]> {
  type ReleaseItem = {
    id: number;
    name?: string;
    tag_name: string;
    html_url: string;
    body?: string;
    published_at?: string;
  };
  const headers: Record<string, string> = {};
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const data = await fetchJsonSafe<ReleaseItem[]>(
    `https://api.github.com/repos/${repo}/releases?per_page=8`,
    headers,
  );
  if (!Array.isArray(data)) return [];
  return data.map((rel) => ({
    idHash: sha256(`gh:${repo}:${rel.id}`),
    providerHint: provider,
    sourceType: 'official',
    sourceName: `GitHub Releases (${repo})`,
    title: `${repo} ${rel.name || rel.tag_name}`,
    snippet: (rel.body ?? '').slice(0, 700),
    url: rel.html_url,
    publishedAtUtc: rel.published_at ? new Date(rel.published_at).toISOString() : new Date().toISOString(),
  }));
}

async function fetchReddit(
  subreddit: string,
  provider: ProviderId,
): Promise<RawFeedItem[]> {
  type RedditListing = {
    data?: {
      children?: Array<{
        data: {
          id: string;
          title: string;
          selftext?: string;
          permalink: string;
          created_utc: number;
          ups: number;
        };
      }>;
    };
  };
  const data = await fetchJsonSafe<RedditListing>(
    `https://www.reddit.com/r/${subreddit}/new.json?limit=25`,
  );
  if (!data?.data?.children) return [];
  return data.data.children
    .filter((c) => c.data.ups >= 5) // basic signal threshold
    .map((c) => ({
      idHash: sha256(`reddit:${c.data.id}`),
      providerHint: provider,
      sourceType: 'community',
      sourceName: `r/${subreddit}`,
      title: c.data.title,
      snippet: (c.data.selftext ?? '').slice(0, 600),
      url: `https://www.reddit.com${c.data.permalink}`,
      publishedAtUtc: new Date(c.data.created_utc * 1000).toISOString(),
    }));
}

async function fetchHackerNews(): Promise<RawFeedItem[]> {
  type HnPayload = {
    hits?: Array<{
      objectID: string;
      title?: string;
      url?: string;
      created_at?: string;
      points?: number;
    }>;
  };
  const sinceSec = Math.floor((Date.now() - 48 * 3600 * 1000) / 1000);
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=quota%20reset%20OR%20rate%20limit&tags=story&numericFilters=created_at_i>${sinceSec}`;
  const data = await fetchJsonSafe<HnPayload>(url);
  if (!data?.hits) return [];
  return data.hits
    .filter((h) => h.title && (h.points ?? 0) >= 10 && PROVIDER_REGEX.test(h.title))
    .map((h) => ({
      idHash: sha256(`hn:${h.objectID}`),
      providerHint: 'unknown',
      sourceType: 'community',
      sourceName: 'Hacker News',
      title: h.title!,
      snippet: '',
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      publishedAtUtc: h.created_at ? new Date(h.created_at).toISOString() : new Date().toISOString(),
    }));
}

async function collectAllFeeds(): Promise<RawFeedItem[]> {
  const [
    oaiStatus,
    antStatus,
    oaiRss,
    gooRss,
    ccRel,
    codexRel,
    gemRel,
    rClaude,
    rOpenAI,
    rGemini,
    hnItems,
  ] = await Promise.all([
    fetchStatusPage('https://status.openai.com/api/v2/incidents.json', 'openai', 'OpenAI Status'),
    fetchStatusPage('https://status.anthropic.com/api/v2/incidents.json', 'anthropic', 'Anthropic Status'),
    fetchTextSafe('https://openai.com/news/rss.xml').then((x) =>
      x ? parseRssItems(x, 'openai', 'OpenAI News') : [],
    ),
    fetchTextSafe('https://blog.google/technology/ai/rss/').then((x) =>
      x ? parseRssItems(x, 'google', 'Google AI Blog') : [],
    ),
    fetchGithubReleases('anthropics/claude-code', 'anthropic'),
    fetchGithubReleases('openai/codex', 'openai'),
    fetchGithubReleases('google-gemini/gemini-cli', 'google'),
    fetchReddit('ClaudeAI', 'anthropic'),
    fetchReddit('OpenAI', 'openai'),
    fetchReddit('GeminiAI', 'google'),
    fetchHackerNews(),
  ]);

  return [
    ...oaiStatus,
    ...antStatus,
    ...oaiRss,
    ...gooRss,
    ...ccRel,
    ...codexRel,
    ...gemRel,
    ...rClaude,
    ...rOpenAI,
    ...rGemini,
    ...hnItems,
  ];
}

function buildExtractionPrompt(candidates: RawFeedItem[], existingIds: string[]): string {
  return `You are a strict data curator for "ResetPulse" (AI Big-3 Reset & Perk Calendar for OpenAI, Anthropic, and Google).
Inspect the candidate feed items below and extract ONLY genuine, verifiable quota reset events, manual reset cards/vouchers, multiplier boosts (e.g., 2x off-peak/weekend), bonus credit drops, zero-burn promo unlocks, or major reset-cycle policy changes occurring on or after 2026-12-01.

Reject rumors with no substance, general AI news, bug reports unrelated to quota/reset, or duplicates of existing event IDs:
Existing IDs: ${JSON.stringify(existingIds.slice(-40))}

Return STRICT valid JSON matching:
{
  "events": [
    {
      "id": "provider-YYYY-MM-DD-short-slug",
      "provider": "openai" | "anthropic" | "google",
      "eventType": "quota_reset" | "reset_card" | "multiplier_boost" | "bonus_credit" | "promo_unlock" | "policy_change",
      "dateBehavior": "fixed" | "shifted" | "rolling" | "recurring" | "one_time",
      "trigger": "auto" | "manual",
      "verification": "official" | "community",
      "startAtUtc": "ISO-8601 UTC datetime",
      "endAtUtc": "ISO-8601 UTC datetime or null",
      "expiresAtUtc": "ISO-8601 UTC datetime or null",
      "plans": ["string"],
      "benefitValue": "short string like '2x Quota', '100% Reset', '$50 Credit' or null",
      "consumptionOrder": "prioritize_bonus" | "after_base" | "replaces_current" | "not_applicable",
      "recurrence": null,
      "sources": ["exact source URL from candidate"],
      "copy": {
        "zh-CN": { "title": "...", "summary": "...", "shiftNote": "..." },
        "zh-TW": { "title": "...", "summary": "...", "shiftNote": "..." },
        "en": { "title": "...", "summary": "...", "shiftNote": "..." },
        "ja": { "title": "...", "summary": "...", "shiftNote": "..." }
      }
    }
  ]
}
If NO candidate qualifies, return {"events": []}. Do NOT invent URLs or events.

Candidates:
${JSON.stringify(candidates, null, 2)}`;
}

async function callGitHubModels(prompt: string): Promise<string> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const model = process.env.GITHUB_MODELS_MODEL || 'openai/gpt-4o-mini';

  const res = await fetch('https://models.github.ai/inference/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'You output strictly valid JSON conforming to the requested schema with no markdown fences.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub Models HTTP ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content ?? '{"events":[]}';
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const enableSearch = process.env.ENABLE_GEMINI_SEARCH === 'true';

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      temperature: 0.1,
      ...(enableSearch
        ? { tools: [{ googleSearch: {} }] }
        : { responseMimeType: 'application/json' }),
    },
  });

  return response.text ?? '{"events":[]}';
}

function extractJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function loadExistingEvents(): { mapByMonth: Map<string, CalendarEvent[]>; allIds: Set<string> } {
  const mapByMonth = new Map<string, CalendarEvent[]>();
  const allIds = new Set<string>();
  const files = fs.readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const parsed = MonthlyEventsFileSchema.parse(
      JSON.parse(fs.readFileSync(path.join(EVENTS_DIR, file), 'utf-8')),
    );
    mapByMonth.set(parsed.month, parsed.events);
    for (const ev of parsed.events) allIds.add(ev.id);
  }
  return { mapByMonth, allIds };
}

async function main(): Promise<void> {
  const cache = loadCache();
  const seenSet = new Set(cache.seenIds);
  const { mapByMonth, allIds } = loadExistingEvents();

  console.log('🔎 Collecting official & community feeds...');
  const rawItems = await collectAllFeeds();
  console.log(`📥 Fetched ${rawItems.length} raw items from monitored sources.`);

  const newRelevantItems: RawFeedItem[] = [];
  for (const item of rawItems) {
    if (seenSet.has(item.idHash)) continue;
    seenSet.add(item.idHash);
    cache.seenIds.push(item.idHash);

    const text = `${item.title} ${item.snippet}`;
    const publishedMs = Date.parse(item.publishedAtUtc);
    if (!Number.isNaN(publishedMs) && publishedMs < TRACKING_START_UTC) continue;

    if (RELEVANT_REGEX.test(text) && (item.providerHint !== 'unknown' || PROVIDER_REGEX.test(text))) {
      newRelevantItems.push(item);
    }
  }

  let engineUsed = 'none (0 new relevant items)';
  const addedEvents: CalendarEvent[] = [];

  if (newRelevantItems.length > 0 || process.env.ENABLE_GEMINI_SEARCH === 'true') {
    const batch = newRelevantItems.slice(0, 15);
    const prompt = buildExtractionPrompt(batch, Array.from(allIds));

    let rawOutput = '{"events":[]}';
    if (process.env.GEMINI_API_KEY) {
      engineUsed =
        process.env.ENABLE_GEMINI_SEARCH === 'true'
          ? 'gemini-api + google-search (A-3)'
          : 'gemini-api-free (A-1)';
      console.log(`🤖 Extracting ${batch.length} candidate(s) via ${engineUsed}...`);
      rawOutput = await callGemini(prompt);
    } else if (process.env.GITHUB_TOKEN) {
      engineUsed = 'github-models (A-2)';
      console.log(`🤖 Extracting ${batch.length} candidate(s) via ${engineUsed}...`);
      rawOutput = await callGitHubModels(prompt);
    } else {
      console.log('⚠️ Neither GEMINI_API_KEY nor GITHUB_TOKEN is configured; skipping AI extraction.');
    }

    try {
      const parsedPayload = JSON.parse(extractJsonBlock(rawOutput)) as { events?: unknown[] };
      for (const candidate of parsedPayload.events ?? []) {
        const validated = CalendarEventSchema.safeParse(candidate);
        if (!validated.success) {
          console.warn('⚠️ Skipped invalid extracted event:', validated.error.issues[0]?.message);
          continue;
        }
        const ev = validated.data;
        if (allIds.has(ev.id)) continue;
        if (new Date(ev.startAtUtc).getTime() < TRACKING_START_UTC) continue;
        if (ev.sources.length === 0) continue; // anti-hallucination guardrail: require source URL

        const ym = ev.startAtUtc.slice(0, 7);
        const list = mapByMonth.get(ym) ?? [];
        list.push(ev);
        list.sort((a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime());
        mapByMonth.set(ym, list);
        allIds.add(ev.id);
        addedEvents.push(ev);
      }
    } catch (err) {
      console.error('❌ Failed to parse AI extraction JSON:', err);
    }
  } else {
    console.log('✨ No new reset/perk candidates matched keyword pre-filter (0 LLM calls used).');
  }

  // Persist newly added monthly event files
  if (addedEvents.length > 0) {
    for (const [ym, events] of mapByMonth.entries()) {
      const filePath = path.join(EVENTS_DIR, `${ym}.json`);
      fs.writeFileSync(
        filePath,
        JSON.stringify({ month: ym, events }, null, 2) + '\n',
        'utf-8',
      );
    }
  }

  // Persist seen cache & meta heartbeat
  const now = new Date();
  const isMonthlyHeartbeat = now.getUTCDate() === 1 && now.getUTCHours() === 0;
  if (addedEvents.length > 0 || isMonthlyHeartbeat || process.env.FORCE_META_UPDATE === 'true') {
    saveCache(cache);
    const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf-8')) as MetaInfo;
    meta.lastSyncedAtUtc = now.toISOString();
    meta.lastSyncEngine = engineUsed;
    fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf-8');
  }

  // Write PR summary artifact if in CI
  if (addedEvents.length > 0) {
    const summaryLines = [
      `## 🔄 ResetPulse Hourly Sync (${addedEvents.length} new event${addedEvents.length > 1 ? 's' : ''})`,
      '',
      `- **Engine**: \`${engineUsed}\``,
      `- **Checked at**: \`${now.toISOString()}\``,
      '',
      ...addedEvents.map(
        (ev) =>
          `- **[${ev.provider.toUpperCase()}]** \`${ev.eventType}\` · \`${ev.dateBehavior}\` — ${ev.copy['zh-CN'].title} ([Source](${ev.sources[0]}))`,
      ),
    ];
    fs.writeFileSync(path.join(ROOT, 'SYNC_SUMMARY.md'), summaryLines.join('\n') + '\n', 'utf-8');
    console.log(`✅ Added ${addedEvents.length} new validated event(s).`);
  }
}

main().catch((err) => {
  console.error('❌ Sync radar error:', err);
  process.exit(1);
});
