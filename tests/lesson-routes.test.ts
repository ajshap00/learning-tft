// Unknown lesson URLs (config/lesson-routes.ts): the rewrites next.config.ts
// adds send unknown track and lesson ids to a path with no page (a 404), and
// leave every real lesson, track and track-finish page alone. Matched here
// with the same path matcher Next uses for rewrites.
import { describe, expect, it } from "vitest";
// @ts-expect-error Next ships its path matcher without type declarations.
import { pathToRegexp as untypedPathToRegexp } from "next/dist/compiled/path-to-regexp";
import { LESSON_NOT_FOUND_PATH, lessonIdsByTrack, unknownLessonRewrites } from "@/config/lesson-routes";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { NextRequest } from "next/server";
import { PROFILE_PATH, badMatchPath, config as proxyConfig, lowercaseLessonPath, proxy } from "@/proxy";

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

// Next matches the rewrites without regard to case, so proxy.ts sends any
// lesson URL with a capital letter to its lowercase form first.
describe("mixed-case lesson URLs", () => {
  const [track] = TRACK_IDS;
  const [lesson] = getLessons(track);

  it("redirect to the same path in lowercase", () => {
    expect(lowercaseLessonPath(`/lessons/${track}/${lesson.id.toUpperCase()}`)).toBe(`/lessons/${track}/${lesson.id}`);
    expect(lowercaseLessonPath(`/lessons/${track.toUpperCase()}`)).toBe(`/lessons/${track}`);
    expect(lowercaseLessonPath(`/lessons/${track}/Final`)).toBe(`/lessons/${track}/final`);
    expect(lowercaseLessonPath("/lessons/Nope/X")).toBe("/lessons/nope/x");
  });

  it("leave lowercase and other paths alone (no redirect loop)", () => {
    for (const t of TRACK_IDS) for (const l of getLessons(t)) expect(lowercaseLessonPath(`/lessons/${t}/${l.id}`)).toBeNull();
    expect(lowercaseLessonPath(`/lessons/${track}/done`)).toBeNull();
    expect(lowercaseLessonPath("/Quizzes")).toBeNull();
  });

  it("then land on the rewrites: lowercase unknown ids answer 404", () => {
    expect(rewritten(lowercaseLessonPath("/lessons/Nope/X") ?? "")).toBe(true);
    expect(rewritten(lowercaseLessonPath(`/lessons/${track}/${lesson.id.toUpperCase()}`) ?? "")).toBe(false);
  });
});

// The menus call the /matches page Profile, so a typed or shared /profile goes there for good.
describe("/profile", () => {
  it("redirects permanently to /matches", () => {
    const response = proxy(new NextRequest("http://localhost:3000/profile"));
    expect(response.status).toBe(308);
    expect(new URL(response.headers.get("location")!).pathname).toBe(PROFILE_PATH);
    expect(PROFILE_PATH).toBe("/matches");
    expect(proxyConfig.matcher).toContain("/profile");
  });
});

describe("game addresses", () => {
  it("answers 404 for an id that can't be a Riot match id, and lets real ones through", () => {
    expect(badMatchPath("/matches/nope")).toBe(true);
    expect(badMatchPath("/matches/%E0%A4%A")).toBe(true);
    expect(badMatchPath("/matches/NA1_1234567890")).toBe(false);
    expect(badMatchPath("/matches")).toBe(false);
    expect(proxyConfig.matcher).toContain("/matches/:path*");
  });
});
