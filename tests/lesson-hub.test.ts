import { describe, expect, it } from "vitest";
import { hubState, levelProgress } from "@/lib/lessons/hub";
import { emptyProgress, type Progress } from "@/lib/lessons/progress";

const TRACKS = [
  { id: "one", lessonIds: ["a", "b", "c"] },
  { id: "two", lessonIds: ["d", "e"] },
  { id: "three", lessonIds: ["f", "g"] },
];

const done = (...ids: string[]): Progress => ({
  version: 1,
  completed: Object.fromEntries(ids.map((id) => [id, { firstTryCorrect: true, at: 1 }])),
});

describe("hubState", () => {
  it("starts a new guest at the first lesson of the first track", () => {
    const s = hubState(TRACKS, emptyProgress());
    expect(s).toMatchObject({ done: 0, total: 7, current: 0, next: { track: 0, lessonId: "a", index: 0 } });
    expect(s.tracks.map((t) => t.done)).toEqual([0, 0, 0]);
  });

  it("continues at the first gap, not after the furthest lesson", () => {
    const s = hubState(TRACKS, done("a", "c"));
    expect(s.next).toEqual({ track: 0, lessonId: "b", index: 1 });
    expect(s.tracks[0]).toEqual({ done: 2, total: 3, nextId: "b" });
  });

  it("moves on to the first unfinished track once the current one is done", () => {
    const s = hubState(TRACKS, done("a", "b", "c", "d"));
    expect(s.current).toBe(1);
    expect(s.next).toEqual({ track: 1, lessonId: "e", index: 1 });
  });

  it("keeps the track from the URL while it is unfinished", () => {
    expect(hubState(TRACKS, emptyProgress(), "three").next).toEqual({ track: 2, lessonId: "f", index: 0 });
    expect(hubState(TRACKS, done("f", "g"), "three").current).toBe(0);
  });

  it("has no next lesson when everything is done", () => {
    const s = hubState(TRACKS, done("a", "b", "c", "d", "e", "f", "g"), "two");
    expect(s).toMatchObject({ done: 7, total: 7, current: 1 });
    expect(s.next).toBeUndefined();
  });

  it("ignores stored ids that are not lessons", () => {
    expect(hubState(TRACKS, done("a", "old-lesson")).done).toBe(1);
  });
});

describe("levelProgress", () => {
  it("reads an untouched level as 0%", () => {
    expect(levelProgress({ done: 0, total: 9 })).toEqual({ done: 0, total: 9, percent: 0, state: "untouched" });
  });

  it("rounds down, so one lesson short never shows 100%", () => {
    expect(levelProgress({ done: 4, total: 10 })).toMatchObject({ percent: 40, state: "partial" });
    expect(levelProgress({ done: 199, total: 200 })).toMatchObject({ percent: 99, state: "partial" });
  });

  it("is complete only with every lesson done", () => {
    expect(levelProgress({ done: 9, total: 9 })).toMatchObject({ percent: 100, state: "complete" });
  });

  it("treats an empty level as untouched and clamps stray counts", () => {
    expect(levelProgress({ done: 0, total: 0 })).toMatchObject({ percent: 0, state: "untouched" });
    expect(levelProgress({ done: 12, total: 10 })).toMatchObject({ done: 10, percent: 100, state: "complete" });
  });
});
