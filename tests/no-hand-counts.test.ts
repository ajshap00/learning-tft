import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { levelsLine, trackBoards } from "@/components/lesson/LessonsPage";
import { TRACK_IDS, getTrack } from "@/lib/lessons";

// Counts of lessons, levels, tracks and steps go stale the moment one is added,
// so the pages that show them derive them from the registry. This fails when
// one is typed by hand ("Nine short lessons", "Three levels", "Four steps").
const ROOT = path.resolve(__dirname, "..");
const NUMBER = "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|\\d+)";
const HAND_COUNT = new RegExp(`\\b${NUMBER}\\s+(?:short\\s+|more\\s+|lesson\\s+)?(?:lessons?|levels?|tracks?|steps?)\\b`, "i");

/** Every .ts/.tsx file under a folder. */
function sources(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) return sources(rel);
    return /\.tsx?$/.test(name) ? [rel] : [];
  });
}

const FILES = [
  "app/(marketing)/page.tsx",
  "lib/landing.ts",
  ...sources("components/home"),
  ...sources("app/(app)/lessons"),
  "components/lesson/LessonsPage.tsx",
  "components/lesson/LessonIndexBoard.tsx",
  "components/lesson/LessonNav.tsx",
  ...sources("components/hub"),
  "components/quiz/QuizHub.tsx",
  "app/(app)/(player)/quizzes/page.tsx",
];

describe("no hand-typed counts", () => {
  it.each(FILES)("%s derives its counts", (file) => {
    const hits = readFileSync(path.join(ROOT, file), "utf8")
      .split("\n")
      // Comments may quote an example; only shown text and code count.
      .flatMap((line, i) => (HAND_COUNT.test(line) && !/^\s*(\/\/|\/?\*|\{\/\*)/.test(line) ? [`${i + 1}: ${line.trim()}`] : []));
    expect(hits).toEqual([]);
  });

  it("tracks.json text names no lesson count", () => {
    const raw = JSON.parse(readFileSync(path.join(ROOT, "content/lessons/tracks.json"), "utf8")) as Record<string, Record<string, string>>;
    const hits = Object.entries(raw).flatMap(([id, track]) =>
      Object.entries(track).flatMap(([field, text]) => (HAND_COUNT.test(text) ? [`${id}.${field}: ${text}`] : [])),
    );
    expect(hits).toEqual([]);
  });

  it("the lessons page counts and names its levels from the registry", () => {
    const tracks = trackBoards();
    expect(tracks.map((t) => t.id)).toEqual([...TRACK_IDS]);
    const line = levelsLine(tracks);
    for (const id of TRACK_IDS) expect(line).toContain(getTrack(id).level);
    expect(levelsLine([{ level: "A" }, { level: "B" }])).toBe("Two levels, in order: A and B.");
  });

  it("the pattern catches the counts it guards against", () => {
    for (const text of ["Nine short lessons", "Three levels, in order", "Three lesson tracks", "Four steps", "10 lessons"]) {
      expect(HAND_COUNT.test(text), text).toBe(true);
    }
    for (const text of ["Lesson 3 of 9", "{count} lessons", "level 5", "Track 1"]) expect(HAND_COUNT.test(text), text).toBe(false);
  });
});
