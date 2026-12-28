export const DEFAULT_DISTRICT_ID = process.env.DEFAULT_DISTRICT_ID || "markapur";
export const DEFAULT_STATE_ID = process.env.DEFAULT_STATE_ID || "ap";

const ALLOWED_EDITOR_ROLES = new Set([
  "sub_editor",
  "senior_editor",
  "chief_editor",
  "admin"
]);

export function isAuthorizedEditorRole(role?: string | null): boolean {
  return Boolean(role && ALLOWED_EDITOR_ROLES.has(role));
}

// Every manually reviewed article passes both verification steps.
const transitions: Record<string, string[]> = {
  draft: ["l1_verified", "rejected"],
  submitted: ["l1_verified", "rejected"],
  l1_verified: ["l2_verified", "rejected"],
  l2_verified: ["published", "rejected"],
  published: ["taken_down"],
};

export function canTransitionStatus(from: string, to: string): boolean {
  return Object.hasOwn(transitions, from) && transitions[from].includes(to);
}

/**
 * Normalizes an Indian mobile number (`9876543210`, `09876543210`, `+91 98765 43210`, `91-9876543210`)
 * to canonical `+91XXXXXXXXXX`. Returns null for non-numeric or invalid numbers.
 */
export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(cleaned)) return null;
  const digits = cleaned.replace(/^\+/, "");
  let national = "";
  if (digits.length === 10) {
    national = digits;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    national = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith("91")) {
    national = digits.slice(2);
  } else {
    return null;
  }
  return /^[6-9][0-9]{9}$/.test(national) ? `+91${national}` : null;
}

export interface CricketCandidate {
  id?: string;
  name?: string;
  matchType?: string;
  status?: string;
  matchStarted?: boolean;
  matchEnded?: boolean;
  score?: Array<{ r?: number; w?: number; o?: number; inning?: string }>;
}

const FINISHED_STATUS_RE =
  /\b(?:won by|match tied|no result|abandoned|drawn|postponed|cancelled|canceled|match over|result)\b/i;

/** Returns true strictly for actively in-progress live cricket matches with real score or live status. */
export function isLiveCricketMatch(m: CricketCandidate): boolean {
  if (m.matchStarted !== true || m.matchEnded !== false) return false;
  const status = (m.status || "").trim();
  if (FINISHED_STATUS_RE.test(status)) return false;
  const hasScore = Array.isArray(m.score) && m.score.length > 0;
  return hasScore || /live|in progress|innings break|opt to|chose to|need \d+|trail|lead/i.test(status);
}

/**
 * Computes a monotonic progress value for a live cricket match so out-of-order/stale
 * upstream API shards (e.g., reverting from 2nd innings back to "Innings Break") never
 * overwrite a newer score.
 */
export function cricketMatchProgressScore(m: CricketCandidate): number {
  const innings = Array.isArray(m.score) ? m.score : [];
  let totalBalls = 0;
  let totalRuns = 0;
  let totalWickets = 0;
  for (const s of innings) {
    const ov = typeof s.o === "number" && Number.isFinite(s.o) ? Math.max(0, s.o) : 0;
    const whole = Math.floor(ov);
    const balls = Math.min(5, Math.round((ov - whole) * 10));
    totalBalls += whole * 6 + balls;
    if (typeof s.r === "number" && Number.isFinite(s.r)) totalRuns += Math.max(0, s.r);
    if (typeof s.w === "number" && Number.isFinite(s.w)) totalWickets += Math.max(0, s.w);
  }
  return innings.length * 1_000_000 + totalBalls * 1_000 + totalWickets * 10 + totalRuns;
}

export interface ParsedLiveCricketItem {
  id: string;
  name: string;
  matchType: string;
  status: string;
  summary: string;
  isLive: boolean;
}

function decodeXmlBasic(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractInningsRuns(side: string): number | null {
  const m = side.match(/(\d+)(?:\/\d+)?/);
  return m ? Number(m[1]) : null;
}

function stripScoreSuffix(side: string): string {
  return side
    .replace(/\s+\d+(?:\/\d+)?(?:\s*&\s*\d+(?:\/\d+)?)*\s*\*?\s*$/, "")
    .replace(/\s*\*$/, "")
    .trim();
}

function cricketPriorityScore(name: string, isLive: boolean): number {
  const text = name.toLowerCase();
  let pts = isLive ? 100 : 0;
  if (/\bindia\b|\bind\b/.test(text)) pts += 30;
  if (/andhra|telangana|hyderabad|sunrisers|\bsrh\b/.test(text)) pts += 20;
  if (/\bipl\b|\bwpl\b/.test(text)) pts += 15;
  if (/australia|england|south africa|new zealand|pakistan|sri lanka|west indies/.test(text)) pts += 8;
  if (/women/.test(text)) pts += 4;
  return pts;
}

/**
 * Parses ESPNcricinfo's official free live scores RSS (`static.cricinfo.com/rss/livescores.xml`).
 * Zero API key, zero 100-hits/day quota, updates continuously (<ttl>2</ttl>).
 */
export function parseCricinfoLiveRss(xml: string): ParsedLiveCricketItem[] {
  const items: ParsedLiveCricketItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (let i = 0; i < itemMatches.length; i++) {
    const block = itemMatches[i];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const rawTitle = titleMatch ? decodeXmlBasic(titleMatch[1]) : "";
    if (!rawTitle) continue;

    const rawLink = linkMatch ? decodeXmlBasic(linkMatch[1]) : "";
    const idMatch = rawLink.match(/\/match\/(\d+)\.html/i);
    const id = idMatch ? `cricinfo-${idMatch[1]}` : `cricinfo-${i}-${rawTitle.slice(0, 16).replace(/\W+/g, "")}`;

    const parts = rawTitle.split(/\s+v\s+/i);
    if (parts.length !== 2) continue;

    const [left, right] = parts;
    const hasDigits = /\d/.test(rawTitle);
    const hasStar = rawTitle.includes("*");
    const isMultiInnings = rawTitle.includes("&");
    const leftRuns = extractInningsRuns(left);
    const rightRuns = extractInningsRuns(right);
    const leftStar = left.includes("*");
    const rightStar = right.includes("*");

    // Skip upcoming matches with no score yet
    if (!hasDigits && !hasStar) continue;

    // Detect single-innings chases where the batting team (*) has already passed the target
    let targetChased = false;
    if (!isMultiInnings && leftRuns !== null && rightRuns !== null) {
      if (rightStar && !leftStar && rightRuns > leftRuns) targetChased = true;
      if (leftStar && !rightStar && leftRuns > rightRuns) targetChased = true;
    }

    const isLive = hasStar && !targetChased;
    const teamA = stripScoreSuffix(left);
    const teamB = stripScoreSuffix(right);
    const matchName = teamA && teamB ? `${teamA} vs ${teamB}` : rawTitle.replace(/\s*\*\s*/g, " ").trim();
    const status = targetChased ? "Result" : isLive ? "Live" : "In Progress";

    items.push({
      id,
      name: matchName,
      matchType: isLive ? "LIVE" : "",
      status,
      summary: rawTitle.replace(/\s*\*\s*/g, "* ").replace(/\s+/g, " ").trim(),
      isLive,
    });
  }

  return items.sort((a, b) => cricketPriorityScore(b.name, b.isLive) - cricketPriorityScore(a.name, a.isLive));
}

const CRICKET_TE_MAP: Array<[RegExp, string]> = [
  [/\bIndia Women\b/gi, "భారత మహిళలు"],
  [/\bSouth Africa Women\b/gi, "దక్షిణాఫ్రికా మహిళలు"],
  [/\bAustralia Women\b/gi, "ఆస్ట్రేలియా మహిళలు"],
  [/\bEngland Women\b/gi, "ఇంగ్లండ్ మహిళలు"],
  [/\bNew Zealand Women\b/gi, "న్యూజిలాండ్ మహిళలు"],
  [/\bWest Indies Women\b/gi, "వెస్టిండీస్ మహిళలు"],
  [/\bSri Lanka Women\b/gi, "శ్రీలంక మహిళలు"],
  [/\bPakistan Women\b/gi, "పాకిస్థాన్ మహిళలు"],
  [/\bBangladesh Women\b/gi, "బంగ్లాదేశ్ మహిళలు"],
  [/\bSouth Africa\b/gi, "దక్షిణాఫ్రికా"],
  [/\bNew Zealand\b/gi, "న్యూజిలాండ్"],
  [/\bWest Indies\b/gi, "వెస్టిండీస్"],
  [/\bSri Lanka\b/gi, "శ్రీలంక"],
  [/\bIndia\b/gi, "భారత్"],
  [/\bAustralia\b/gi, "ఆస్ట్రేలియా"],
  [/\bEngland\b/gi, "ఇంగ్లండ్"],
  [/\bPakistan\b/gi, "పాకిస్థాన్"],
  [/\bBangladesh\b/gi, "బంగ్లాదేశ్"],
  [/\bAfghanistan\b/gi, "ఆఫ్ఘనిస్థాన్"],
  [/\bHyderabad\b/gi, "హైదరాబాద్"],
  [/\bAndhra Warriors\b/gi, "ఆంధ్ర వారియర్స్"],
  [/\bAndhra\b/gi, "ఆంధ్ర"],
  [/\bTelangana\b/gi, "తెలంగాణ"],
  [/\bMumbai\b/gi, "ముంబై"],
  [/\bChennai\b/gi, "చెన్నై"],
  [/\bBengaluru\b/gi, "బెంగళూరు"],
  [/\bKolkata\b/gi, "కోల్‌కతా"],
  [/\bInnings Break\b/gi, "ఇన్నింగ్స్ విరామం"],
  [/\bopt to bowl\b/gi, "బౌలింగ్ ఎంచుకుంది"],
  [/\bopt to bat\b/gi, "బ్యాటింగ్ ఎంచుకుంది"],
  [/\bneed (\d+) runs in (\d+) balls\b/gi, "$2 బంతుల్లో $1 పరుగులు అవసరం"],
];

/** Localizes common cricket teams and match status strings into clean Telugu for the live ticker. */
export function localizeCricketTextTe(text: string): string {
  let out = text;
  for (const [pattern, replacement] of CRICKET_TE_MAP) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const TELUGU_SCRIPT_RE = /[\u0C00-\u0C7F]/;
const TELUGU_LETTER_RE = /[\u0C05-\u0C39\u0C58-\u0C61]/;

/** Returns true when text contains Telugu letters. */
export function hasTeluguScript(text?: string | null): boolean {
  return Boolean(text && TELUGU_LETTER_RE.test(text));
}

/** Returns true when an article has genuine non-Telugu English headline text. */
export function hasEnglishHeadline(a: { titleEn?: string | null }): boolean {
  const t = (a.titleEn || "").trim();
  return t.length >= 4 && !TELUGU_SCRIPT_RE.test(t) && /[A-Za-z]/.test(t);
}

export interface TranslatedText {
  title: string;
  summary?: string;
}

/** Checks whether an article needs client/server translation to render cleanly in targetLang. */
export function needsTranslation(
  a: { titleEn?: string | null; titleTe?: string | null; summaryEn?: string | null; summaryTe?: string | null },
  targetLang: "en" | "te",
): boolean {
  if (targetLang === "en") {
    const summaryHasTe = TELUGU_SCRIPT_RE.test(a.summaryEn || "");
    return !hasEnglishHeadline(a) || summaryHasTe;
  }
  const titleMissingTe = !hasTeluguScript(a.titleTe);
  const summaryMissingTe = Boolean((a.summaryEn || "").trim().length >= 10 && !hasTeluguScript(a.summaryTe));
  return titleMissingTe || summaryMissingTe;
}

/** Returns a shallow copy of an article with cached translation overlaid without changing id, order, media, or sourceUrl. */
export function applyTranslationOverlay<
  T extends { id: string; titleEn: string; titleTe: string; summaryEn: string; summaryTe: string },
>(article: T, targetLang: "en" | "te", cache: Record<string, TranslatedText>): T {
  const hit = cache[`${targetLang}:${article.id}`];
  if (!hit) return article;
  if (targetLang === "en") {
    return {
      ...article,
      titleEn: hit.title || article.titleEn,
      summaryEn: hit.summary || article.summaryEn,
    };
  }
  return {
    ...article,
    titleTe: hit.title || article.titleTe,
    summaryTe: hit.summary || article.summaryTe,
  };
}

/** Counts unread stories across both internal DB stories and live RSS items. */
export function countUnreadStories(items: Array<{ id: string }>, readIds: string[]): number {
  const seen = new Set(readIds);
  let count = 0;
  for (const item of items) {
    if (!seen.has(item.id)) count += 1;
  }
  return count;
}

/** Filters strictly unread stories, optionally keeping the currently active card visible mid-read. */
export function filterUnreadStories<T extends { id: string }>(
  items: T[],
  snapshotReadIds: Set<string>,
  activeId?: string,
): T[] {
  return items.filter((item) => !snapshotReadIds.has(item.id) || (activeId !== undefined && item.id === activeId));
}

/** Validates a Reporter ID / Press Card reference (3–40 safe alphanumeric/dash/slash chars). */
export function isValidReporterIdCode(raw: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9/_-]{2,39}$/.test(raw.trim());
}

const PRIVATE_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|\[::1\]|::1|\[?f[cd][0-9a-f]{2}:|\[?fe80:)/i;

/** SSRF guard: allows only public http(s) URLs with no embedded credentials or private/metadata hosts. */
export function isSafeExternalUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (u.username || u.password) return false;
    if (!u.hostname || PRIVATE_HOST_RE.test(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** Strict public HTTPS URL guard for user-supplied media/image/video fields. */
export function isSafeHttpsUrl(raw: string): boolean {
  return raw.trim().toLowerCase().startsWith("https://") && isSafeExternalUrl(raw);
}

/** Verifies browser Origin matches the request host to block cross-origin CSRF mutations. */
export function isAllowedCsrfOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Security invariant: self-service signup MUST always initialize as "reader".
 * Elevated roles ("reporter", editors, "admin") can ONLY be granted by an admin approval.
 */
export function initialSignupRole(_requestedRole?: string | null): "reader" {
  return "reader";
}

const HEADLINE_NON_WORD_RE = /[^\p{L}\p{M}\p{N}\s]/gu;

export function tokenizeHeadline(s: string): Set<string> {
  const tokens = new Set<string>();
  const parts = s.toLowerCase().replace(HEADLINE_NON_WORD_RE, " ").split(/\s+/);
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i];
    if (w.length >= 3) tokens.add(w);
  }
  return tokens;
}

export function tokenSimilarity(s1: Set<string>, s2: Set<string>): number {
  if (s1.size < 2 || s2.size < 2) return 0;
  const small = s1.size <= s2.size ? s1 : s2;
  const large = s1.size <= s2.size ? s2 : s1;
  let common = 0;
  for (const w of small) {
    if (large.has(w)) common += 1;
  }
  return common / (s1.size + s2.size - common);
}

export function headlineSimilarity(a: string, b: string): number {
  return tokenSimilarity(tokenizeHeadline(a), tokenizeHeadline(b));
}
