/**
 * Hourly Zero-Cost Cloud Radar for AI Big-3 Reset & Perk Calendar
 *
 * TRUST MODEL:
 *  Strict allowlist ONLY (data/sources.json):
 *   - Official Status Page APIs (OpenAI, Anthropic)
 *   - Official News/Blog RSS feeds (OpenAI, Google)
 *   - Official CLI GitHub Releases (claude-code, codex, gemini-cli)
 *   - Curated Official & Leadership X accounts (via RSS bridge mirrors or optional Gemini Grounding)
 *  Random strangers (Reddit / HN / arbitrary forums) are excluded so new events can safely auto-publish!
 *
 * AI EXTRACTION ENGINES (auto-detected):
 *  1. GEMINI_API_KEY -> Gemini API (Free Tier or Paid Tier; set ENABLE_GEMINI_SEARCH=true for Google Search Grounding)
 *  2. GITHUB_TOKEN   -> GitHub Models Free Tier (Plan A-2: $0, zero external API keys)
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
const SOURCES_PATH = path.join(DATA_DIR, 'sources.json');

interface SourcesConfig {
  rssBridgeMirrors: string[];
  officialStatusApis: Array<{ provider: ProviderId; name: string; url: string }>;
  officialRssFeeds: Array<{ provider: ProviderId; name: string; url: string }>;
  publicNewsRssFeeds?: Array<{ provider: ProviderId; name: string; url: string }>;
  officialGithubReleases: Array<{ provider: ProviderId; repo: string }>;
  trustedXAccounts: Array<{ provider: ProviderId; handle: string; role: string }>;
}

interface RawFeedItem {
  idHash: string;
  providerHint: ProviderId;
  sourceName: string;
  authorHandle?: string;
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

// Fast local keyword pre-filter — avoids spending any LLM calls on unrelated announcements
const RELEVANT_REGEX =
  /\b(quota|reset|rate[\s-]?limit|usage[\s-]?limit|reset\s*card|reset\s*pass|voucher|2x|3x|double\s*(quota|limit|usage)|off[\s-]?peak|weekend\s*(bonus|boost|2x)|bonus\s*credit|free\s*credit|extra\s*usage|rolling\s*window|5[\s-]?hour|weekly\s*(limit|cap|reset)|billing\s*cycle|zero[\s-]?burn|free\s*for\s*(all|plus|pro))\b|(重置|重置卡|额度|配额|翻倍|多倍|双倍|赠金|顺延|滑动窗口|非高峰)/i;

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

function loadSources(): SourcesConfig {
  return JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf-8')) as SourcesConfig;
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
    seenIds: cache.seenIds.slice(-2500),
  };
  fs.writeFileSync(CACHE_PATH, JSON.stringify(trimmed, null, 2) + '\n', 'utf-8');
}

async function fetchJsonSafe<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'ResetPulse-Calendar-Bot/1.0 (+https://github.com/lhalcyon/ai-reset)',
        Accept: 'application/json',
        ...headers,
      },
      signal: AbortSignal.timeout(12_000),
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
      headers: {
        'User-Agent': 'ResetPulse-Calendar-Bot/1.0 (+https://github.com/lhalcyon/ai-reset)',
        Accept: 'application/rss+xml, application/xml, text/xml, */*',
      },
      signal: AbortSignal.timeout(10_000),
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
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeXUrl(link: string, handle: string): string {
  // Rewrite RSSHub / Nitter links back to canonical x.com URLs
  const statusMatch = link.match(/status\/(\d+)/i);
  if (statusMatch) {
    return `https://x.com/${handle}/status/${statusMatch[1]}`;
  }
  return link.startsWith('http') ? link : `https://x.com/${handle}`;
}

function parseRssItems(
  xml: string,
  providerHint: ProviderId,
  sourceName: string,
  authorHandle?: string,
): RawFeedItem[] {
  const items: RawFeedItem[] = [];
  const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    const title = stripXml(block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    const rawLink = stripXml(block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '');
    const desc = stripXml(block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i)?.[1] ?? '');
    const pubDateRaw = stripXml(block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '');
    const published =
      pubDateRaw && !Number.isNaN(Date.parse(pubDateRaw))
        ? new Date(pubDateRaw).toISOString()
        : new Date().toISOString();

    if (!title && !desc) continue;
    // Skip pure retweets from unrelated third-party accounts
    if (authorHandle && /^(RT by|RT @)/i.test(title)) continue;

    const url = authorHandle ? normalizeXUrl(rawLink, authorHandle) : rawLink;
    if (!url) continue;

    items.push({
      idHash: sha256(`${sourceName}:${url}`),
      providerHint,
      sourceName,
      authorHandle,
      title: title || desc.slice(0, 140),
      snippet: desc.slice(0, 2000),
      url,
      publishedAtUtc: published,
    });
  }
  return items.slice(0, 12);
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
    sourceName,
    title: inc.name,
    snippet: (inc.incident_updates?.[0]?.body ?? '').slice(0, 650),
    url: inc.shortlink || url.replace('/api/v2/incidents.json', ''),
    publishedAtUtc: inc.created_at ? new Date(inc.created_at).toISOString() : new Date().toISOString(),
  }));
}

async function fetchGithubReleases(repo: string, provider: ProviderId): Promise<RawFeedItem[]> {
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
    sourceName: `GitHub Releases (${repo})`,
    title: `${repo} ${rel.name || rel.tag_name}`,
    snippet: (rel.body ?? '').slice(0, 700),
    url: rel.html_url,
    publishedAtUtc: rel.published_at ? new Date(rel.published_at).toISOString() : new Date().toISOString(),
  }));
}

async function fetchTrustedXAccount(
  account: { provider: ProviderId; handle: string; role: string },
  mirrors: string[],
): Promise<{ items: RawFeedItem[]; mirrorUsed: string | null }> {
  const customBase = process.env.RSSHUB_BASE_URL?.replace(/\/$/, '');
  const candidateUrls: Array<{ mirror: string; feedUrl: string }> = [];

  if (customBase) {
    candidateUrls.push({
      mirror: customBase,
      feedUrl: `${customBase}/twitter/user/${account.handle}`,
    });
  }
  for (const mirror of mirrors) {
    const clean = mirror.replace(/\/$/, '');
    if (clean.includes('/twitter/user')) {
      candidateUrls.push({ mirror: clean, feedUrl: `${clean}/${account.handle}` });
    } else {
      candidateUrls.push({ mirror: clean, feedUrl: `${clean}/${account.handle}/rss` });
    }
  }

  for (const { mirror, feedUrl } of candidateUrls) {
    const xml = await fetchTextSafe(feedUrl);
    if (xml && xml.includes('<item')) {
      return {
        items: parseRssItems(
          xml,
          account.provider,
          `X @${account.handle} (${account.role})`,
          account.handle,
        ),
        mirrorUsed: mirror,
      };
    }
  }
  return { items: [], mirrorUsed: null };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function collectTrustedFeeds(config: SourcesConfig): Promise<RawFeedItem[]> {
  const statusPromise = Promise.all(
    config.officialStatusApis.map((s) => fetchStatusPage(s.url, s.provider, s.name)),
  ).then((arr) => arr.flat());

  const officialRssPromise = Promise.all(
    config.officialRssFeeds.map((f) =>
      fetchTextSafe(f.url).then((xml) => (xml ? parseRssItems(xml, f.provider, f.name) : [])),
    ),
  ).then((arr) => arr.flat());

  const publicNewsPromise = Promise.all(
    (config.publicNewsRssFeeds ?? []).map((f) =>
      fetchTextSafe(f.url).then((xml) => (xml ? parseRssItems(xml, f.provider, f.name) : [])),
    ),
  ).then((arr) => arr.flat());

  const githubPromise = Promise.all(
    config.officialGithubReleases.map((r) => fetchGithubReleases(r.repo, r.provider)),
  ).then((arr) => arr.flat());

  // Fetch trusted X accounts in small concurrent batches to avoid rate limiting public RSS mirrors
  const xResults: RawFeedItem[] = [];
  let xSuccessAccounts = 0;
  const mirrorHits = new Map<string, number>();
  const failedHandles: string[] = [];

  const batchSize = 3;
  for (let i = 0; i < config.trustedXAccounts.length; i += batchSize) {
    const slice = config.trustedXAccounts.slice(i, i + batchSize);
    const batchOut = await Promise.all(
      slice.map(async (acc) => ({
        handle: acc.handle,
        ...(await fetchTrustedXAccount(acc, config.rssBridgeMirrors)),
      })),
    );
    for (const res of batchOut) {
      if (res.mirrorUsed && res.items.length > 0) {
        xSuccessAccounts += 1;
        mirrorHits.set(res.mirrorUsed, (mirrorHits.get(res.mirrorUsed) ?? 0) + 1);
        xResults.push(...res.items);
      } else {
        failedHandles.push(`@${res.handle}`);
      }
    }
    if (i + batchSize < config.trustedXAccounts.length) {
      await sleep(200);
    }
  }

  const [statusItems, officialRssItems, publicNewsItems, githubItems] = await Promise.all([
    statusPromise,
    officialRssPromise,
    publicNewsPromise,
    githubPromise,
  ]);

  const mirrorSummary =
    Array.from(mirrorHits.entries())
      .map(([m, c]) => `${m} (${c})`)
      .join(', ') || 'none';
  console.log(
    `📊 Feed breakdown — Status: ${statusItems.length}, Official RSS: ${officialRssItems.length}, GitHub: ${githubItems.length}, Public News RSS: ${publicNewsItems.length}, X: ${xResults.length} items (${xSuccessAccounts}/${config.trustedXAccounts.length} accounts via ${mirrorSummary})`,
  );
  if (xSuccessAccounts === 0 && config.trustedXAccounts.length > 0) {
    console.warn(
      '⚠️ WARNING: 0 trusted X accounts returned items! All configured rssBridgeMirrors failed or rate-limited.',
    );
  } else if (failedHandles.length > 0) {
    console.warn(`⚠️ X accounts with 0 items fetched: ${failedHandles.join(', ')}`);
  }

  return [...statusItems, ...officialRssItems, ...githubItems, ...xResults, ...publicNewsItems];
}

const PACIFIC_TZ = 'America/Los_Angeles';

function formatPacificTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PACIFIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  const tzName = get('timeZoneName') || 'PT';
  const offset = tzName === 'PDT' ? 'UTC-7' : 'UTC-8';
  return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')} ${tzName} (${offset})`;
}

function getPacificDateParts(ms: number): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PACIFIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/**
 * Converts a Pacific wall-clock date/time (America/Los_Angeles, DST-aware) to UTC epoch ms.
 */
function pacificWallClockToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): number {
  const guessUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  // Two-pass fixed point handles PST (UTC-8) / PDT (UTC-7) transitions accurately
  let utcMs = guessUtc + 8 * 3600_000;
  for (let i = 0; i < 2; i++) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: PACIFIC_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(utcMs));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const renderedHour = get('hour') === 24 ? 0 : get('hour');
    const renderedAsUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      renderedHour,
      get('minute'),
      0,
    );
    utcMs += guessUtc - renderedAsUtc;
  }
  return utcMs;
}

/**
 * Deterministic guard against LLM timezone conversion hallucinations (e.g. writing "5pm PST" as
 * "17:00:00Z" instead of "01:00:00Z", or marking a future timestamp as "confirmed").
 */
function guardExtractedTimestamp(
  ev: CalendarEvent,
  matchedCandidates: RawFeedItem[],
  nowMs: number,
): CalendarEvent {
  const startMs = Date.parse(ev.startAtUtc);
  if (Number.isNaN(startMs)) return ev;

  const validPubTimes = matchedCandidates
    .map((c) => Date.parse(c.publishedAtUtc))
    .filter((ms) => !Number.isNaN(ms))
    .sort((a, b) => a - b);
  const latestPubMs = validPubTimes.length > 0 ? validPubTimes[validPubTimes.length - 1] : null;

  const futureGraceMs = 15 * 60_000;
  const isConfirmedInFuture = ev.status === 'confirmed' && startMs > nowMs + futureGraceMs;
  const isConfirmedFarAfterSource =
    ev.status === 'confirmed' && latestPubMs !== null && startMs > latestPubMs + 4 * 3600_000;

  if (!isConfirmedInFuture && !isConfirmedFarAfterSource) {
    return ev;
  }

  // Try recovering a Pacific-Time-copied-as-UTC mistake using the LLM's HH:mm on the source's PT date (±1 day)
  if (latestPubMs !== null) {
    const startDate = new Date(startMs);
    const llmHour = startDate.getUTCHours();
    const llmMin = startDate.getUTCMinutes();
    const ptBase = getPacificDateParts(latestPubMs);
    const baseNoonUtc = Date.UTC(ptBase.year, ptBase.month - 1, ptBase.day, 12, 0, 0);

    let bestPtCandidateMs: number | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const dayOffset of [-1, 0, 1]) {
      const shifted = new Date(baseNoonUtc + dayOffset * 86_400_000);
      const candMs = pacificWallClockToUtcMs(
        shifted.getUTCFullYear(),
        shifted.getUTCMonth() + 1,
        shifted.getUTCDate(),
        llmHour,
        llmMin,
      );
      const deltaFromPub = candMs - latestPubMs;
      if (candMs <= nowMs + futureGraceMs && deltaFromPub >= -2 * 3600_000 && deltaFromPub <= 3 * 3600_000) {
        const dist = Math.abs(deltaFromPub);
        if (dist < bestDist) {
          bestDist = dist;
          bestPtCandidateMs = candMs;
        }
      }
    }

    if (bestPtCandidateMs !== null) {
      const correctedIso = new Date(bestPtCandidateMs).toISOString();
      console.warn(
        `🛡️ Corrected likely PT-as-UTC hallucination for ${ev.id}: ${ev.startAtUtc} -> ${correctedIso} (source published ${new Date(latestPubMs).toISOString()})`,
      );
      return { ...ev, startAtUtc: correctedIso };
    }
  }

  if (isConfirmedInFuture) {
    if (latestPubMs !== null && latestPubMs <= nowMs + futureGraceMs) {
      const fallbackIso = new Date(latestPubMs).toISOString();
      console.warn(
        `🛡️ Confirmed event ${ev.id} had future startAtUtc (${ev.startAtUtc} > now); snapped to confirmation source publishedAtUtc (${fallbackIso})`,
      );
      return { ...ev, startAtUtc: fallbackIso };
    }
    console.warn(
      `🛡️ Confirmed event ${ev.id} had future startAtUtc (${ev.startAtUtc} > now) with no past source; downgrading status to "upcoming"`,
    );
    return { ...ev, status: 'upcoming' };
  }

  return ev;
}

interface PendingUpcomingSummary {
  id: string;
  provider: ProviderId;
  eventType: CalendarEvent['eventType'];
  dateBehavior: CalendarEvent['dateBehavior'];
  consumptionOrder: CalendarEvent['consumptionOrder'];
  plans: string[];
  startAtUtc: string;
  title: string;
  timeTbd: boolean;
}

function buildExtractionPrompt(
  candidates: RawFeedItem[],
  existingIds: string[],
  pendingUpcoming: PendingUpcomingSummary[],
  trustedHandles: string[],
): string {
  const searchNote =
    process.env.ENABLE_GEMINI_SEARCH === 'true'
      ? `You may also run Google Search strictly limited to official OpenAI / Anthropic / Google pages and posts from these verified handles ONLY: ${trustedHandles.join(', ')}. Ignore unverified random users.`
      : 'Extract ONLY from the trusted candidate items provided below. Do NOT invent events or URLs.';

  const nowUtc = new Date().toISOString();
  const nowPt = formatPacificTime(nowUtc);
  const annotatedCandidates = candidates.map((c) => ({
    ...c,
    publishedAtPt: formatPacificTime(c.publishedAtUtc),
  }));

  return `You are a strict automated curator for "ResetPulse" (AI Big-3 Reset & Perk Calendar for OpenAI, Anthropic, and Google).
Current UTC time: ${nowUtc}
Current US Pacific time: ${nowPt}
${searchNote}

Extract ONLY genuine, confirmed OR officially announced UPCOMING quota resets, manual reset cards/vouchers, multiplier boosts (e.g. 2x off-peak/weekend), bonus credit drops, zero-burn promo unlocks, or major reset-cycle policy changes occurring on or after 2026-12-01.

SOURCE STRICTNESS:
- Items from Official Status APIs, Official Blogs, Official GitHub Releases, and Trusted X Lead accounts (@thsottiaux, @_mohansolo, @bcherny, etc.) are first-party official sources ("verification": "official").
- Items from "Google News RSS (...)" are supplemental news discovery feeds: ONLY extract an event from a Google News RSS item if it clearly reports an official OpenAI/Anthropic/Google announcement or quotes a verified lead handle. Ignore speculation, rumors, or opinion pieces.

TIMEZONE & UTC CONVERSION RULES (CRITICAL — NEVER VIOLATE):
- All timestamps ("startAtUtc", "endAtUtc", "expiresAtUtc") MUST be true UTC ISO-8601 strings ending in "Z".
- NEVER copy a Pacific Time (PST/PDT) clock hour directly into a UTC ("Z") timestamp!
- Conversion formula:
  * PST = UTC-8 -> ADD 8 hours to get UTC (example: 2026-12-31 17:00 PST / 5pm PST = 2027-01-01T01:00:00Z, NOT 2027-01-01T17:00:00Z!).
  * PDT = UTC-7 -> ADD 7 hours to get UTC (example: 17:00 PDT = next day 00:00:00Z).
- Check each candidate's "publishedAtPt" alongside "publishedAtUtc" to avoid off-by-one-day mistakes across UTC midnight.
- If a post announces a reset has JUST landed ("reset landed", "back to 100%", "enjoy a full usage reset") without stating a different past clock time, use that confirmation post's "publishedAtUtc" directly as "startAtUtc".
- STATUS RULE: Only set "status": "confirmed" if the event has ALREADY started/landed ("startAtUtc" <= Current UTC time). If "startAtUtc" is in the future (> Current UTC time), "status" MUST be "upcoming".

FUTURE / UPCOMING & IN-PLACE UPDATE RULES:
1. If a lead/official source announces or explicitly schedules a future reset (including relative dates like "tomorrow" or "in 3 days", which MUST be calculated relative to that item's publishedAtPt in US Pacific Time since OpenAI/Anthropic/Google leads are based in California), set "status": "upcoming" and "timeTbd": true (use "YYYY-MM-DDT20:00:00Z" — noon Pacific Time — as startAtUtc when the exact time is not stated).
2. Check the Pending Upcoming Events list below. If a new candidate CONFIRMS the exact landing time or updates/reschedules one of those pending events, include "updatesId": "<that pending event's id>", set "status": "confirmed" (ONLY when already landed) and "timeTbd": false (when exact time is now known), and provide the accurately converted UTC startAtUtc and source URL. Preserve the existing event's "dateBehavior", "consumptionOrder", and "plans" unless the new announcement explicitly changes them.
3. Skip duplicates of already-confirmed IDs: ${JSON.stringify(existingIds.slice(-40))}

Pending Upcoming / TBD Events (eligible for in-place update via "updatesId"):
${JSON.stringify(pendingUpcoming, null, 2)}

Return STRICT valid JSON:
{
  "events": [
    {
      "updatesId": "optional existing upcoming event id to update in-place, or null",
      "id": "provider-YYYY-MM-DD-short-slug",
      "provider": "openai" | "anthropic" | "google",
      "eventType": "quota_reset" | "reset_card" | "multiplier_boost" | "bonus_credit" | "promo_unlock" | "policy_change",
      "dateBehavior": "fixed" | "shifted" | "rolling" | "recurring" | "one_time",
      "trigger": "auto" | "manual",
      "verification": "official",
      "status": "confirmed" | "upcoming",
      "timeTbd": false,
      "startAtUtc": "ISO-8601 UTC datetime",
      "endAtUtc": "ISO-8601 UTC datetime or null",
      "expiresAtUtc": "ISO-8601 UTC datetime or null",
      "plans": ["string"],
      "benefitValue": "short string like '2x Quota', '100% Reset', '$50 Credit' or null",
      "consumptionOrder": "prioritize_bonus" | "after_base" | "replaces_current" | "not_applicable",
      "recurrence": null,
      "sources": ["exact source URL from candidate"],
      "copy": {
        "zh-CN": { "title": "non-empty string", "summary": "non-empty string", "shiftNote": "non-empty string (NEVER null; explain cycle shift impact or TBD)" },
        "zh-TW": { "title": "non-empty string", "summary": "non-empty string", "shiftNote": "non-empty string (NEVER null)" },
        "en": { "title": "non-empty string", "summary": "non-empty string", "shiftNote": "non-empty string (NEVER null)" },
        "ja": { "title": "non-empty string", "summary": "non-empty string", "shiftNote": "non-empty string (NEVER null)" }
      }
    }
  ]
}
IMPORTANT: Every "title", "summary", and "shiftNote" inside "copy" MUST be a non-empty string (never null).
If NO candidate qualifies, return {"events": []}.

Trusted Candidates:
${JSON.stringify(annotatedCandidates, null, 2)}`;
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
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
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

const DEFAULT_SHIFT_NOTES = {
  'zh-CN': '周期顺延影响待官方确认（服务端自动全局重置通常会顺延个人周刷新计时）。',
  'zh-TW': '週期順延影響待官方確認（伺服器端自動全域重置通常會順延個人週重新整理計時）。',
  en: 'Reset cycle impact TBD (automatic server-side global resets typically shift personal weekly timers).',
  ja: 'リセット周期への影響は公式詳細待ち（サーバー側の自動グローバルリセットは通常7日間周期が順延されます）。',
} as const;

function toIsoOrNull(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const ms = Date.parse(val);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function clampStr(val: unknown, minLen: number, maxLen: number, fallback: string): string {
  const s = typeof val === 'string' ? val.trim() : '';
  const chosen = s.length >= minLen ? s : fallback;
  return chosen.length > maxLen ? chosen.slice(0, maxLen - 1) + '…' : chosen;
}

function sanitizeExtractedEvent(raw: Record<string, unknown>): Record<string, unknown> {
  const startIso = toIsoOrNull(raw.startAtUtc) ?? new Date().toISOString();
  const provider =
    raw.provider === 'openai' || raw.provider === 'anthropic' || raw.provider === 'google'
      ? raw.provider
      : 'openai';

  const rawId = typeof raw.id === 'string' ? raw.id : `${provider}-${startIso.slice(0, 10)}-event`;
  const cleanId =
    rawId
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `${provider}-${startIso.slice(0, 10)}-event`;

  const plans = Array.isArray(raw.plans)
    ? raw.plans.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).map((p) => p.trim())
    : [];
  if (plans.length === 0) {
    plans.push(
      provider === 'openai'
        ? 'ChatGPT Plus / Pro / Codex'
        : provider === 'anthropic'
          ? 'Claude Pro / Max'
          : 'Google Antigravity / AI Pro',
    );
  }

  const sources = Array.isArray(raw.sources)
    ? raw.sources.filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u.trim())).map((u) => u.trim())
    : [];

  const benefitRaw = typeof raw.benefitValue === 'string' && raw.benefitValue.trim() ? raw.benefitValue.trim() : null;
  const benefitValue = benefitRaw && benefitRaw.length > 48 ? benefitRaw.slice(0, 47) + '…' : benefitRaw;

  const rawCopy = (typeof raw.copy === 'object' && raw.copy !== null ? raw.copy : {}) as Record<
    string,
    Record<string, unknown> | undefined
  >;
  const enSrc = rawCopy.en ?? rawCopy['zh-CN'] ?? {};
  const fallbackTitle = clampStr(enSrc.title, 2, 140, `${provider.toUpperCase()} Quota Reset`);
  const fallbackSummary = clampStr(
    enSrc.summary,
    4,
    400,
    fallbackTitle.length >= 4 ? fallbackTitle : `${provider.toUpperCase()} Quota Reset`,
  );

  const buildLocale = (lang: 'zh-CN' | 'zh-TW' | 'en' | 'ja') => {
    const loc = rawCopy[lang] ?? {};
    const title = clampStr(loc.title, 2, 140, fallbackTitle);
    const summary = clampStr(loc.summary, 4, 400, title.length >= 4 ? title : fallbackSummary);
    const shiftNote = clampStr(loc.shiftNote, 4, 320, DEFAULT_SHIFT_NOTES[lang]);
    return { title, summary, shiftNote };
  };

  return {
    ...raw,
    id: cleanId,
    provider,
    verification:
      raw.verification === 'official' || raw.verification === 'community' || raw.verification === 'baseline'
        ? raw.verification
        : 'official',
    status: raw.status === 'upcoming' ? 'upcoming' : 'confirmed',
    timeTbd: typeof raw.timeTbd === 'boolean' ? raw.timeTbd : false,
    startAtUtc: startIso,
    endAtUtc: toIsoOrNull(raw.endAtUtc),
    expiresAtUtc: toIsoOrNull(raw.expiresAtUtc),
    plans,
    benefitValue,
    consumptionOrder:
      raw.consumptionOrder === 'prioritize_bonus' ||
      raw.consumptionOrder === 'after_base' ||
      raw.consumptionOrder === 'replaces_current' ||
      raw.consumptionOrder === 'not_applicable'
        ? raw.consumptionOrder
        : 'replaces_current',
    recurrence: raw.recurrence ?? null,
    sources,
    copy: {
      'zh-CN': buildLocale('zh-CN'),
      'zh-TW': buildLocale('zh-TW'),
      en: buildLocale('en'),
      ja: buildLocale('ja'),
    },
  };
}

function loadExistingEvents(): {
  mapByMonth: Map<string, CalendarEvent[]>;
  eventById: Map<string, { month: string; event: CalendarEvent }>;
} {
  const mapByMonth = new Map<string, CalendarEvent[]>();
  const eventById = new Map<string, { month: string; event: CalendarEvent }>();
  const files = fs.readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const parsed = MonthlyEventsFileSchema.parse(
      JSON.parse(fs.readFileSync(path.join(EVENTS_DIR, file), 'utf-8')),
    );
    mapByMonth.set(parsed.month, parsed.events);
    for (const ev of parsed.events) {
      eventById.set(ev.id, { month: parsed.month, event: ev });
    }
  }
  return { mapByMonth, eventById };
}

async function main(): Promise<void> {
  const sourcesConfig = loadSources();
  const totalMonitored =
    sourcesConfig.officialStatusApis.length +
    sourcesConfig.officialRssFeeds.length +
    (sourcesConfig.publicNewsRssFeeds?.length ?? 0) +
    sourcesConfig.officialGithubReleases.length +
    sourcesConfig.trustedXAccounts.length;

  const cache = loadCache();
  const seenSet = new Set(cache.seenIds);
  const { mapByMonth, eventById } = loadExistingEvents();

  console.log(`🔎 Checking ${totalMonitored} strictly allowlisted official & leadership sources...`);
  const rawItems = await collectTrustedFeeds(sourcesConfig);
  console.log(`📥 Fetched ${rawItems.length} items from allowlisted sources.`);

  const newRelevantItems: RawFeedItem[] = [];
  for (const item of rawItems) {
    if (seenSet.has(item.idHash)) continue;
    seenSet.add(item.idHash);
    cache.seenIds.push(item.idHash);

    const text = `${item.title} ${item.snippet}`;
    const publishedMs = Date.parse(item.publishedAtUtc);
    if (!Number.isNaN(publishedMs) && publishedMs < TRACKING_START_UTC) continue;

    if (RELEVANT_REGEX.test(text)) {
      newRelevantItems.push(item);
    }
  }

  let engineUsed = 'none (0 new official items)';
  const addedEvents: CalendarEvent[] = [];
  const updatedEvents: CalendarEvent[] = [];

  if (newRelevantItems.length > 0 || process.env.ENABLE_GEMINI_SEARCH === 'true') {
    // Sort newest first so the freshest announcements are never pushed out of the batch cap
    newRelevantItems.sort(
      (a, b) => Date.parse(b.publishedAtUtc) - Date.parse(a.publishedAtUtc),
    );
    const batch = newRelevantItems.slice(0, 20);
    console.log(
      `🎯 Matched ${newRelevantItems.length} relevant item(s) (passing top ${batch.length} newest to extractor):`,
    );
    for (const c of batch.slice(0, 8)) {
      console.log(`   - [${c.publishedAtUtc}] ${c.sourceName}: ${c.url}`);
    }
    const trustedHandles = sourcesConfig.trustedXAccounts.map((a) => `@${a.handle}`);
    const confirmedIds = Array.from(eventById.values())
      .filter((x) => x.event.status !== 'upcoming' && !x.event.timeTbd)
      .map((x) => x.event.id);
    const pendingUpcoming: PendingUpcomingSummary[] = Array.from(eventById.values())
      .filter((x) => x.event.status === 'upcoming' || x.event.timeTbd)
      .map((x) => ({
        id: x.event.id,
        provider: x.event.provider,
        eventType: x.event.eventType,
        dateBehavior: x.event.dateBehavior,
        consumptionOrder: x.event.consumptionOrder,
        plans: x.event.plans,
        startAtUtc: x.event.startAtUtc,
        title: x.event.copy.en.title,
        timeTbd: x.event.timeTbd,
      }));

    const candidateByUrl = new Map<string, RawFeedItem>();
    for (const item of batch) {
      candidateByUrl.set(item.url.trim(), item);
    }

    const prompt = buildExtractionPrompt(batch, confirmedIds, pendingUpcoming, trustedHandles);

    let rawOutput = '{"events":[]}';
    if (process.env.GEMINI_API_KEY) {
      engineUsed =
        process.env.ENABLE_GEMINI_SEARCH === 'true'
          ? 'gemini-api + google-search (A-3)'
          : 'gemini-api-free (A-1)';
      console.log(`🤖 Extracting ${batch.length} official candidate(s) via ${engineUsed}...`);
      rawOutput = await callGemini(prompt);
    } else if (process.env.GITHUB_TOKEN) {
      engineUsed = 'github-models (A-2)';
      console.log(`🤖 Extracting ${batch.length} official candidate(s) via ${engineUsed}...`);
      rawOutput = await callGitHubModels(prompt);
    } else {
      console.log('⚠️ Neither GEMINI_API_KEY nor GITHUB_TOKEN is configured; skipping AI extraction.');
    }

    try {
      const parsedPayload = JSON.parse(extractJsonBlock(rawOutput)) as {
        events?: Array<Record<string, unknown>>;
      };
      const rawEvents = parsedPayload.events ?? [];
      console.log(`📦 Extractor returned ${rawEvents.length} candidate event(s).`);
      for (const rawCandidate of rawEvents) {
        const updatesId =
          typeof rawCandidate.updatesId === 'string' && rawCandidate.updatesId.trim()
            ? rawCandidate.updatesId.trim()
            : null;
        const { updatesId: _ignored, ...candidateWithoutMeta } = rawCandidate;
        void _ignored;

        const sanitized = sanitizeExtractedEvent(candidateWithoutMeta);
        const validated = CalendarEventSchema.safeParse(sanitized);
        if (!validated.success) {
          const details = validated.error.issues
            .map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`)
            .join('; ');
          console.warn(`⚠️ Skipped invalid extracted event (${details}):`, JSON.stringify(sanitized).slice(0, 500));
          continue;
        }
        const matchedCandidates = validated.data.sources
          .map((src) => candidateByUrl.get(src.trim()))
          .filter((item): item is RawFeedItem => Boolean(item));
        const ev = guardExtractedTimestamp(validated.data, matchedCandidates, Date.now());
        if (new Date(ev.startAtUtc).getTime() < TRACKING_START_UTC) continue;
        if (ev.sources.length === 0) continue;

        // Check if this updates an existing upcoming/TBD event in-place
        const targetId = updatesId || (eventById.has(ev.id) ? ev.id : null);
        const existingRecord = targetId ? eventById.get(targetId) : undefined;

        if (existingRecord) {
          const canUpdateInPlace =
            existingRecord.event.status === 'upcoming' || existingRecord.event.timeTbd;
          if (!canUpdateInPlace) continue; // Do not overwrite already confirmed historical events

          // Remove old record from its previous month bucket (handles cross-month reschedules cleanly)
          const oldList = mapByMonth.get(existingRecord.month) ?? [];
          mapByMonth.set(
            existingRecord.month,
            oldList.filter((item) => item.id !== existingRecord.event.id),
          );
          eventById.delete(existingRecord.event.id);

          // Preserve stable ID, merge unique sources, and guard curated cycle metadata from LLM regressions
          const sameAutoQuotaReset =
            existingRecord.event.eventType === 'quota_reset' &&
            ev.eventType === 'quota_reset' &&
            ev.trigger === 'auto';
          const preservedDateBehavior =
            sameAutoQuotaReset &&
            ev.dateBehavior === 'one_time' &&
            (existingRecord.event.dateBehavior === 'shifted' ||
              existingRecord.event.dateBehavior === 'fixed')
              ? existingRecord.event.dateBehavior
              : ev.dateBehavior;
          const preservedConsumptionOrder =
            sameAutoQuotaReset &&
            ev.consumptionOrder === 'not_applicable' &&
            existingRecord.event.consumptionOrder === 'replaces_current'
              ? existingRecord.event.consumptionOrder
              : ev.consumptionOrder;

          const mergedEvent: CalendarEvent = {
            ...ev,
            id: existingRecord.event.id,
            dateBehavior: preservedDateBehavior,
            consumptionOrder: preservedConsumptionOrder,
            sources: Array.from(new Set([...existingRecord.event.sources, ...ev.sources])),
          };
          const nextYm = mergedEvent.startAtUtc.slice(0, 7);
          const nextList = mapByMonth.get(nextYm) ?? [];
          nextList.push(mergedEvent);
          nextList.sort(
            (a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime(),
          );
          mapByMonth.set(nextYm, nextList);
          eventById.set(mergedEvent.id, { month: nextYm, event: mergedEvent });
          updatedEvents.push(mergedEvent);
        } else {
          const ym = ev.startAtUtc.slice(0, 7);
          const list = mapByMonth.get(ym) ?? [];
          list.push(ev);
          list.sort((a, b) => new Date(a.startAtUtc).getTime() - new Date(b.startAtUtc).getTime());
          mapByMonth.set(ym, list);
          eventById.set(ev.id, { month: ym, event: ev });
          addedEvents.push(ev);
        }
      }
    } catch (err) {
      console.error('❌ Failed to parse AI extraction JSON:', err);
    }
  } else {
    console.log('✨ No new official reset/perk announcements detected (0 LLM calls used).');
  }

  const totalChanged = addedEvents.length + updatedEvents.length;
  if (totalChanged > 0) {
    for (const [ym, events] of mapByMonth.entries()) {
      const filePath = path.join(EVENTS_DIR, `${ym}.json`);
      fs.writeFileSync(filePath, JSON.stringify({ month: ym, events }, null, 2) + '\n', 'utf-8');
    }
  }

  const now = new Date();
  const isMonthlyHeartbeat = now.getUTCDate() === 1 && now.getUTCHours() === 0;
  if (totalChanged > 0 || isMonthlyHeartbeat || process.env.FORCE_META_UPDATE === 'true') {
    saveCache(cache);
    const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf-8')) as MetaInfo;
    meta.lastSyncedAtUtc = now.toISOString();
    meta.lastSyncEngine = engineUsed;
    meta.monitoredSourcesCount = totalMonitored;
    fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf-8');
  }

  if (totalChanged > 0) {
    const summaryLines = [
      `## 🔄 ResetPulse Auto-Sync (${addedEvents.length} added, ${updatedEvents.length} updated)`,
      '',
      `- **Engine**: \`${engineUsed}\``,
      `- **Synced at**: \`${now.toISOString()}\``,
      '',
      ...addedEvents.map(
        (ev) =>
          `- **[NEW · ${ev.provider.toUpperCase()}]** \`${ev.status}${ev.timeTbd ? '/TBD' : ''}\` · \`${ev.eventType}\` — ${ev.copy['zh-CN'].title} ([Source](${ev.sources[0]}))`,
      ),
      ...updatedEvents.map(
        (ev) =>
          `- **[UPDATED · ${ev.provider.toUpperCase()}]** \`${ev.status}${ev.timeTbd ? '/TBD' : ''}\` · \`${ev.startAtUtc}\` — ${ev.copy['zh-CN'].title} ([Source](${ev.sources[ev.sources.length - 1]}))`,
      ),
    ];
    fs.writeFileSync(path.join(ROOT, 'SYNC_SUMMARY.md'), summaryLines.join('\n') + '\n', 'utf-8');
    console.log(`✅ Synced: ${addedEvents.length} added, ${updatedEvents.length} updated.`);
  }
}

main().catch((err) => {
  console.error('❌ Sync radar error:', err);
  process.exit(1);
});
