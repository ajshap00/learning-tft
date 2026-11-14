/**
 * Internal "last checked" metadata for hand-made and patch-sensitive content.
 * Data files carry it as a top-level `_verified` block; lesson and replay
 * files as an optional `verified` field. Never shown on the site: it feeds
 * `npm run review-content` (scripts/review-after-patch.mjs), which lists what
 * to re-check after a patch.
 *
 * - patch: the set-style patch the content was last checked against ("18.6"),
 *   or null when it never was.
 * - checkedOn: the day of that check, YYYY-MM-DD, or null.
 * - scope: what the facts depend on.
 *   "patch": numbers or picks that can change any patch (boards, item numbers,
 *   augment examples); stale once the current patch is newer.
 *   "set": facts that hold for the whole set (game rules, names); stale when
 *   the set changes.
 *   "evergreen": teaching principles true in every set; never stale once checked.
 *   "unverified": not checked yet; always listed.
 * - notes: optional, one line on what was checked.
 *
 * Pure, with no imports, so the review script (plain Node) can load it too.
 */

export const VERIFIED_SCOPES = ["patch", "set", "evergreen", "unverified"] as const;
export type VerifiedScope = (typeof VERIFIED_SCOPES)[number];

export type Verified = {
  patch: string | null;
  checkedOn: string | null;
  scope: VerifiedScope;
  notes?: string;
};

const PATCH = /^\d+\.\d+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = new Set(["patch", "checkedOn", "scope", "notes"]);

/** What is wrong with a metadata block (empty when it is valid). */
export function verifiedProblems(raw: unknown): string[] {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return ["must be an object { patch, checkedOn, scope, notes? }"];
  const block = raw as Record<string, unknown>;
  const problems: string[] = [];
  for (const key of Object.keys(block)) if (!KEYS.has(key)) problems.push(`unknown field "${key}"`);
  if (!VERIFIED_SCOPES.includes(block.scope as VerifiedScope)) problems.push(`"scope" must be one of ${VERIFIED_SCOPES.join(", ")}`);
  const unverified = block.scope === "unverified";
  if (unverified) {
    if (block.patch !== null || block.checkedOn !== null) problems.push(`an unverified block has "patch" and "checkedOn" null`);
  } else {
    if (typeof block.patch !== "string" || !PATCH.test(block.patch)) problems.push(`"patch" must be a set-style patch like "18.6"`);
    if (typeof block.checkedOn !== "string" || !DAY.test(block.checkedOn)) problems.push(`"checkedOn" must be a date, YYYY-MM-DD`);
  }
  if (block.notes !== undefined && (typeof block.notes !== "string" || block.notes.trim() === "")) problems.push(`"notes" must be a non-empty string when present`);
  return problems;
}

/** Compares two set-style patches numerically ("18.10" is after "18.6"): negative when a is older. */
export function comparePatches(a: string, b: string): number {
  const [aSet, aPatch] = a.split(".").map(Number);
  const [bSet, bPatch] = b.split(".").map(Number);
  return aSet - bSet || aPatch - bPatch;
}

export type ReviewStatus = "current" | "stale" | "unverified";

/** Whether content checked as `block` needs another look on `currentPatch` (missing or invalid metadata counts as unverified). */
export function reviewStatus(block: unknown, currentPatch: string): ReviewStatus {
  if (verifiedProblems(block).length > 0) return "unverified";
  const { scope, patch } = block as Verified;
  if (scope === "unverified" || patch === null) return "unverified";
  if (scope === "evergreen") return "current";
  if (scope === "set") return patch.split(".")[0] === currentPatch.split(".")[0] ? "current" : "stale";
  return comparePatches(patch, currentPatch) < 0 ? "stale" : "current";
}
