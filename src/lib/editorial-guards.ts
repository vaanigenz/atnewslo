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
