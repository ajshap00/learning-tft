/**
 * What `npm run review-content` checks (scripts/review-after-patch.mjs): every
 * lesson, replay, quiz bank, cheat-sheet data file and board file, with its
 * "last checked" metadata (lib/sets/verified.ts), and which of them need
 * another look on the current patch (data/sets/current.json). Reads files
 * only; changes nothing.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { reviewStatus, verifiedProblems } from "../../lib/sets/verified.ts";
import { previewSet } from "../../lib/sets/preview.ts";
import { PATCH_CALENDAR } from "../../config/patches.ts";

/** Report groups, in the order they print. */
export const GROUPS = ["Lessons", "Replays", "Quiz banks", "Cheat sheet and game data", "Boards"];

/** Hand-made or patch-sensitive data files, by group: data/<name> or data/sets/<set>/<name>. */
const DATA_FILES = {
  "Quiz banks": ["sets/advanced-quiz.json", "sets/augment-examples.json"],
  "Cheat sheet and game data": [
    "rules.json",
    "levelling.json",
    "sets/set-notes.json",
    "sets/item-effects.json",
    "sets/search-aliases.json",
    "sets/unit-items.json",
    "sets/item-number-review.json",
    "sets/set-details.json",
    "sets/tft-augments.json",
    "sets/tft-champion.json",
    "sets/tft-item.json",
    "sets/tft-queues.json",
    "sets/tft-trait.json",
  ],
  Boards: ["sets/meta-boards.json", "sets/meta-comps.json", "sets/board-notes.json", "sets/source-aliases.json", "sets/meta-boards-skip.json", "sets/meta-boards-owner.json", "sets/formation-intents.json", "sets/unit-profiles.json"],
};

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const jsonIn = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : []);

/** The current set and patch from data/sets/current.json, or the PREVIEW_SET set as lib/sets reads it (lib/sets/preview.ts). */
export function currentOf(root) {
  const { setNumber, patch } = readJson(path.join(root, "data", "sets", "current.json"));
  const preview = previewSet({
    value: process.env.PREVIEW_SET,
    vercelEnv: process.env.VERCEL_ENV,
    hasData: (n) => existsSync(path.join(root, "data", "sets", String(n), "manifest.json")),
    calendar: PATCH_CALENDAR,
  });
  return preview && preview.setNumber !== setNumber ? { ...preview, from: "PREVIEW_SET" } : { setNumber, patch, from: "data/sets/current.json" };
}

/**
 * Every reviewed file: { group, id, file (relative), verified (the block, or undefined), problems }.
 * Lessons and replays use the optional `verified` field; data files and quiz banks `_verified`.
 */
export function collectContent(root, setNumber = currentOf(root).setNumber) {
  const entries = [];
  const add = (group, id, rel, block) => entries.push({ group, id, file: rel, verified: block, problems: block === undefined ? ["no metadata"] : verifiedProblems(block) });

  const lessonsDir = path.join(root, "content", "lessons");
  const tracks = existsSync(lessonsDir) ? readdirSync(lessonsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "replays").map((d) => d.name).sort() : [];
  for (const track of tracks) {
    for (const f of jsonIn(path.join(lessonsDir, track))) {
      const raw = readJson(path.join(lessonsDir, track, f));
      add("Lessons", raw.id ?? f.replace(/\.json$/, ""), path.posix.join("content/lessons", track, f), raw.verified);
    }
  }
  for (const track of tracks) {
    for (const f of jsonIn(path.join(lessonsDir, "replays", track))) {
      const raw = readJson(path.join(lessonsDir, "replays", track, f));
      add("Replays", raw.lessonId ?? f.replace(/\.json$/, ""), path.posix.join("content/lessons/replays", track, f), raw.verified);
    }
  }
  for (const f of jsonIn(path.join(root, "content", "quizzes"))) {
    const raw = readJson(path.join(root, "content", "quizzes", f));
    add("Quiz banks", f.replace(/\.json$/, ""), path.posix.join("content/quizzes", f), Array.isArray(raw) ? undefined : raw._verified);
  }
  // Each lesson track's final quiz bank (lib/quizzes/final-bank.ts), listed as "final/<track>".
  for (const f of jsonIn(path.join(root, "content", "quizzes", "final"))) {
    const raw = readJson(path.join(root, "content", "quizzes", "final", f));
    add("Quiz banks", `final/${f.replace(/\.json$/, "")}`, path.posix.join("content/quizzes/final", f), Array.isArray(raw) ? undefined : raw._verified);
  }
  for (const [group, names] of Object.entries(DATA_FILES)) {
    for (const name of names) {
      const rel = name.startsWith("sets/") ? path.posix.join("data/sets", String(setNumber), name.slice(5)) : path.posix.join("data", name);
      if (!existsSync(path.join(root, rel))) continue;
      add(group, path.posix.basename(rel, ".json"), rel, readJson(path.join(root, rel))._verified);
    }
  }
  return entries;
}

/** The entries that need a look on `patch`, with their status ("stale" or "unverified"). */
export function needsReview(entries, patch) {
  return entries.map((e) => ({ ...e, status: reviewStatus(e.verified, patch) })).filter((e) => e.status !== "current");
}

/** The report as lines of text. */
export function reportLines(root) {
  const { setNumber, patch, from } = currentOf(root);
  const entries = collectContent(root, setNumber);
  const flagged = needsReview(entries, patch);
  const lines = [`Set ${setNumber}, patch ${patch} (${from}).`, ""];
  if (flagged.length === 0) lines.push("Everything was checked on this patch.");
  for (const group of GROUPS) {
    const inGroup = flagged.filter((e) => e.group === group);
    if (inGroup.length === 0) continue;
    lines.push(`${group}: ${inGroup.length} to check`);
    for (const e of inGroup) {
      const v = e.verified;
      const why =
        e.status === "stale"
          ? `checked on patch ${v.patch} (${v.checkedOn}, ${v.scope})`
          : e.problems.length > 0 && e.verified !== undefined
            ? `bad metadata: ${e.problems.join("; ")}`
            : "never checked";
      lines.push(`  ${e.id}  ${why}  ${e.file}`);
    }
    lines.push("");
  }
  const counts = GROUPS.map((g) => `${g} ${flagged.filter((e) => e.group === g).length}/${entries.filter((e) => e.group === g).length}`);
  lines.push(`To check: ${flagged.length} of ${entries.length} files (${counts.join(", ")}).`);
  return lines;
}
