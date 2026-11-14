import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { verifiedProblems, type Verified } from "./verified";

/**
 * "New in this set": hand-written notes on the set's own mechanic, saved as
 * data/sets/<set>/set-notes.json. Set-specific names are allowed here because
 * the text lives in set data. The cheat sheet shows them after "The screen";
 * a set without the file shows an empty state instead.
 */
export type SetNotes = {
  title: string;
  paragraphs: string[];
  /** Where the facts came from. */
  source: string;
  /** The patch the notes were last checked against ("18.1"), from the file's `_verified` block; null when never checked. */
  patch: string | null;
  /** The day of that check, YYYY-MM-DD, from `_verified`; null when never checked. */
  checkedOn: string | null;
};

export const SET_NOTES_LIMITS = { paragraphs: { min: 3, max: 6 }, sentenceWords: 30, titleChars: 60 } as const;

/** Rank words never appear on the site. */
const RANK_WORDS = /\b(rank|ranked|mmr|elo|ladder|lp)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Checks one set-notes object and returns it. Throws naming the problem. */
export function validateSetNotes(raw: unknown): SetNotes {
  const fail = (problem: string): never => {
    throw new Error(`Set notes: ${problem}`);
  };
  if (!isRecord(raw)) return fail("must be an object");
  const text = (key: string): string => {
    const value = raw[key];
    if (typeof value !== "string" || value.trim() === "") return fail(`"${key}" must be a non-empty string`);
    return value.trim();
  };
  const title = text("title");
  if (title.length > SET_NOTES_LIMITS.titleChars) fail(`"title" must be at most ${SET_NOTES_LIMITS.titleChars} characters`);
  const source = text("source");
  const problems = verifiedProblems(raw._verified);
  if (problems.length > 0) fail(`"_verified" ${problems.join("; ")}`);
  const { patch, checkedOn } = raw._verified as Verified;
  const { min, max } = SET_NOTES_LIMITS.paragraphs;
  if (!Array.isArray(raw.paragraphs) || raw.paragraphs.length < min || raw.paragraphs.length > max) {
    fail(`"paragraphs" must hold ${min} to ${max} entries`);
  }
  const paragraphs = (raw.paragraphs as unknown[]).map((p, i) => {
    if (typeof p !== "string" || p.trim() === "") return fail(`paragraph ${i + 1} must be a non-empty string`);
    for (const sentence of p.split(/(?<=[.?!])\s+/)) {
      if (sentence.trim().split(/\s+/).length > SET_NOTES_LIMITS.sentenceWords) {
        fail(`paragraph ${i + 1} has a sentence over ${SET_NOTES_LIMITS.sentenceWords} words`);
      }
    }
    if (RANK_WORDS.test(p)) fail(`paragraph ${i + 1} uses a rank word`);
    return p.trim();
  });
  return { title, paragraphs, source, patch, checkedOn };
}

/** The notes for a set, or null when the set has no set-notes.json. Throws when the file is invalid. */
export function getSetNotes(setNumber: number, setsDir = path.join(process.cwd(), "data", "sets")): SetNotes | null {
  const file = path.join(setsDir, String(setNumber), "set-notes.json");
  if (!existsSync(file)) return null;
  return validateSetNotes(JSON.parse(readFileSync(file, "utf8")));
}

