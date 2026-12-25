export const DEFAULT_DISTRICT_ID = process.env.DEFAULT_DISTRICT_ID || "markapur";
export const DEFAULT_STATE_ID = process.env.DEFAULT_STATE_ID || "ap";

export const ALLOWED_EDITOR_ROLES = new Set([
  "sub_editor",
  "senior_editor",
  "chief_editor",
  "admin"
]);

const MANDAL_ID_RE = /^(all|[a-z0-9-]+)$/;

/**
 * Strict allowlist validator for mandal IDs before passing to Supabase `.or(...)` filters.
 * Prevents PostgREST filter injection (commas, dots, parentheses, operators).
 */
export function isValidMandalId(value: string): boolean {
  return value.length >= 2 && value.length <= 48 && MANDAL_ID_RE.test(value);
}

export function isAuthorizedEditorRole(role?: string | null): boolean {
  return Boolean(role && ALLOWED_EDITOR_ROLES.has(role));
}

/**
 * Server-side 3-level editorial Sensitivity Guard.
 * Non-normal stories (politics, crime, legal, health, POCSO, sensitive_blur) CANNOT be published
 * unless they have already cleared L2 Senior Fact-Check (`status === "l2_verified"`).
 */
export function canTransitionStatus(
  fromStatus: string,
  toStatus: string,
  sensitivityFlag: string
): { allowed: boolean; reason?: string } {
  if (toStatus === "published" && sensitivityFlag !== "normal" && fromStatus !== "l2_verified") {
    return {
      allowed: false,
      reason: "Blocked by Sensitivity Guard: complete L2 Senior Fact-Check first."
    };
  }
  const transitions: Record<string,string[]> = {
    draft: ["l1_verified","rejected"],
    submitted: ["l1_verified","rejected"],
    l1_verified: ["l2_verified","published","rejected"],
    l2_verified: ["published","rejected"],
    published: ["taken_down"]
  };
  if (!transitions[fromStatus]?.includes(toStatus)) return {allowed:false, reason:"Invalid review step. Refresh the queue."};
  return { allowed: true };
}

/**
 * Jaccard token similarity check used to flag duplicate headlines in Citizen Reporter submissions.
 * Matches `mobile/src/screens/ReporterScreen.tsx`.
 */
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
