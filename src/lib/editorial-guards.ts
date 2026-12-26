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

/**
 * Security invariant: self-service signup MUST always initialize as "reader".
 * Elevated roles ("reporter", editors, "admin") can ONLY be granted by an admin approval.
 */
export function initialSignupRole(_requestedRole?: string | null): "reader" {
  return "reader";
}

export function headlineSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
  const s1 = tokenize(a);
  const s2 = tokenize(b);
  if (s1.size < 2 || s2.size < 2) return 0;
  let common = 0;
  s1.forEach((w) => {
    if (s2.has(w)) common += 1;
  });
  return common / (s1.size + s2.size - common);
}
