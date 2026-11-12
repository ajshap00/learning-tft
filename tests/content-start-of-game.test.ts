import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getGlossary } from "@/lib/glossary";
import { TRACK_IDS, getLessons } from "@/lib/lessons";

/** Every JSON file under a folder, recursively. */
function jsonFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return jsonFiles(full);
    return name.endsWith(".json") ? [full] : [];
  });
}

// Owner, 2026-11-12: a game opens with the encounter, then monster rounds; there is no carousel in stage 1.
const STALE = /opens with a carousel|starts with a carousel|opening carousel|carousel where everyone picks at once/i;

describe("the start of a game is told one way", () => {
  it("no lesson, quiz, glossary or set-notes text says the game opens with a carousel", () => {
    const root = process.cwd();
    const files = [...jsonFiles(path.join(root, "content")), ...jsonFiles(path.join(root, "data", "sets")).filter((f) => f.endsWith("set-notes.json"))];
    for (const file of files) expect(readFileSync(file, "utf8"), file).not.toMatch(STALE);
  });

  it("the rendered lesson and glossary text agrees", () => {
    const lessons = TRACK_IDS.flatMap((id) => getLessons(id));
    expect(JSON.stringify(lessons)).not.toMatch(STALE);
    expect(JSON.stringify(getGlossary())).not.toMatch(STALE);
    const flow = JSON.stringify(lessons.find((l) => l.id === "game-flow"));
    expect(flow).toContain("encounter");
    expect(flow).toContain("There is no carousel in stage 1");
  });
});
