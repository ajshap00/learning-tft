import type { PatchStart } from "@/config/patches";

/**
 * PREVIEW_SET: build a coming set beside the live one (docs/new-set-runbook.md).
 * With PREVIEW_SET=19 in local dev or a Vercel preview, the site reads set 19
 * as the current set while data/sets/current.json still names the live set.
 * Ignored in production (VERCEL_ENV=production), when the value is not a whole
 * set number, and when that set has no downloaded files. Pure, so it is tested
 * without the files; lib/sets/index.ts passes in the environment and the checks.
 */
export type PreviewInput = {
  /** process.env.PREVIEW_SET */
  value: string | undefined;
  /** process.env.VERCEL_ENV */
  vercelEnv: string | undefined;
  /** Whether `npm run fetch-set-data` saved files for this set. */
  hasData: (setNumber: number) => boolean;
  calendar: readonly PatchStart[];
};

/** The preview set and its patch, or null when the live set (current.json) applies. */
export function previewSet({ value, vercelEnv, hasData, calendar }: PreviewInput): { setNumber: number; patch: string } | null {
  if (vercelEnv === "production") return null;
  const trimmed = value?.trim() ?? "";
  if (!/^\d+$/.test(trimmed)) return null;
  const setNumber = Number(trimmed);
  if (setNumber < 1 || !hasData(setNumber)) return null;
  // The set's first patch on the calendar, else its .1 patch.
  const patch = calendar.find((p) => p.set === setNumber)?.patch ?? `${setNumber}.1`;
  return { setNumber, patch };
}
