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
