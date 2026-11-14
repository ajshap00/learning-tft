// Unknown lesson URLs (config/lesson-routes.ts): the rewrites next.config.ts
// adds send unknown track and lesson ids to a path with no page (a 404), and
// leave every real lesson, track and track-finish page alone. Matched here
// with the same path matcher Next uses for rewrites.
import { describe, expect, it } from "vitest";
// @ts-expect-error Next ships its path matcher without type declarations.
import { pathToRegexp as untypedPathToRegexp } from "next/dist/compiled/path-to-regexp";
import { LESSON_NOT_FOUND_PATH, lessonIdsByTrack, unknownLessonRewrites } from "@/config/lesson-routes";
import { TRACK_IDS, getLessons } from "@/lib/lessons";

const pathToRegexp = untypedPathToRegexp as (path: string, keys: unknown[], options: Record<string, unknown>) => RegExp;
const rewrites = unknownLessonRewrites();
const matchers = rewrites.map((r) => pathToRegexp(r.source, [], { strict: true, sensitive: false, delimiter: "/" }));
const rewritten = (url: string) => matchers.some((m) => m.test(url));

describe("unknown lesson rewrites", () => {
  it("know every lesson in every track", () => {
    const byTrack = lessonIdsByTrack();
    expect(Object.keys(byTrack).sort()).toEqual([...TRACK_IDS].sort());
    for (const track of TRACK_IDS) expect(byTrack[track].sort()).toEqual(getLessons(track).map((l) => l.id).sort());
  });

  it("leave real pages alone", () => {
    for (const track of TRACK_IDS) {
      expect(rewritten(`/lessons/${track}`), track).toBe(false);
      expect(rewritten(`/lessons/${track}/done`), track).toBe(false);
      expect(rewritten(`/lessons/${track}/final`), track).toBe(false);
      // A lesson id may never take a track page's name.
      for (const page of ["done", "final"]) expect(getLessons(track).map((l) => l.id), page).not.toContain(page);
      for (const lesson of getLessons(track)) expect(rewritten(`/lessons/${track}/${lesson.id}`), lesson.id).toBe(false);
    }
    expect(rewritten("/lessons")).toBe(false);
    expect(rewritten("/quizzes")).toBe(false);
  });

  it("send unknown track and lesson ids to the 404 path", () => {
    const [track] = TRACK_IDS;
    const [lesson] = getLessons(track);
    for (const url of [
      "/lessons/decisions/wait-x",
      `/lessons/${track}/${lesson.id}-x`,
      `/lessons/${track}/x${lesson.id}`,
      `/lessons/${track}/done-x`,
      `/lessons/${track}/final-x`,
      "/lessons/nope/final",
      "/lessons/nope",
      "/lessons/nope/x",
      "/lessons/nope/done",
      `/lessons/${track}x/${lesson.id}`,
    ])
      expect(rewritten(url), url).toBe(true);
    expect(rewrites.every((r) => r.destination === LESSON_NOT_FOUND_PATH)).toBe(true);
  });
});
