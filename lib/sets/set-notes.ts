import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { verifiedProblems, type Verified } from "./verified";

/**
 * "New in this set": hand-written notes on the set's own mechanic, saved as
 * data/sets/<set>/set-notes.json. Set-specific names are allowed here because
 * the text lives in set data. The cheat sheet shows the confirmed lines near
 * its end (never the unconfirmed ones); a set without the file shows an empty
 * state instead.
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
  /**
   * Facts from older notes that the latest check could not confirm in the current data: kept for the next check, never
   * shown on the page. Null when every fact was confirmed (or dropped).
   */
  unconfirmed: { lastSeen: string; paragraphs: string[] } | null;
  /** Game pictures that help a beginner recognise the mechanic (Data Dragon only), with a short line each. */
  examples: { name: string; imageUrl: string; text: string }[];
};

export const SET_NOTES_LIMITS = { paragraphs: { min: 1, max: 6 }, examples: 6, sentenceWords: 30, titleChars: 60 } as const;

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
  const prose = (p: unknown, where: string): string => {
    if (typeof p !== "string" || p.trim() === "") return fail(`${where} must be a non-empty string`);
    for (const sentence of p.split(/(?<=[.?!])\s+/)) {
      if (sentence.trim().split(/\s+/).length > SET_NOTES_LIMITS.sentenceWords) {
        fail(`${where} has a sentence over ${SET_NOTES_LIMITS.sentenceWords} words`);
      }
    }
    if (RANK_WORDS.test(p)) fail(`${where} uses a rank word`);
    return p.trim();
  };
  const paragraphs = (raw.paragraphs as unknown[]).map((p, i) => prose(p, `paragraph ${i + 1}`));
  let unconfirmed: SetNotes["unconfirmed"] = null;
  if (raw.unconfirmed !== undefined) {
    const u = raw.unconfirmed;
    if (!isRecord(u) || typeof u.lastSeen !== "string" || !/^\d+\.\d+$/.test(u.lastSeen)) fail(`"unconfirmed" needs a "lastSeen" patch like "18.1"`);
    const list = (u as Record<string, unknown>).paragraphs;
    if (!Array.isArray(list) || list.length === 0 || list.length > max) fail(`"unconfirmed.paragraphs" must hold 1 to ${max} entries`);
    unconfirmed = {
      lastSeen: (u as { lastSeen: string }).lastSeen,
      paragraphs: (list as unknown[]).map((p, i) => prose(p, `unconfirmed paragraph ${i + 1}`)),
    };
  }
  const rawExamples = raw.examples ?? [];
  if (!Array.isArray(rawExamples) || rawExamples.length > SET_NOTES_LIMITS.examples) fail(`"examples" must hold at most ${SET_NOTES_LIMITS.examples} entries`);
  const examples = (rawExamples as unknown[]).map((e, i) => {
    if (!isRecord(e) || typeof e.name !== "string" || typeof e.text !== "string" || typeof e.imageUrl !== "string") {
      return fail(`example ${i + 1} needs "name", "imageUrl" and "text"`);
    }
    // Game art comes only from Data Dragon (the one host next/image allows for it).
    if (!e.imageUrl.startsWith("https://ddragon.leagueoflegends.com/cdn/")) fail(`example ${i + 1} picture must come from Data Dragon`);
    return { name: e.name.trim(), imageUrl: e.imageUrl, text: prose(e.text, `example ${i + 1} text`) };
  });
  return { title, paragraphs, source, patch, checkedOn, unconfirmed, examples };
}

/** The notes for a set, or null when the set has no set-notes.json. Throws when the file is invalid. */
export function getSetNotes(setNumber: number, setsDir = path.join(process.cwd(), "data", "sets")): SetNotes | null {
  const file = path.join(setsDir, String(setNumber), "set-notes.json");
  if (!existsSync(file)) return null;
  return validateSetNotes(JSON.parse(readFileSync(file, "utf8")));
}

