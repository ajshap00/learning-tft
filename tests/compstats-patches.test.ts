import { describe, expect, it } from "vitest";
import { PATCH_CALENDAR } from "@/config/patches";
import { patchOfGame, rawKeepPatches } from "@/lib/compstats/patches";

const at = (iso: string) => Date.parse(iso);

describe("patch calendar", () => {
  it("is in date order with unique patches", () => {
    const starts = PATCH_CALENDAR.map((p) => Date.parse(p.startsAt));
    expect(starts.every((t) => Number.isFinite(t))).toBe(true);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(new Set(PATCH_CALENDAR.map((p) => p.patch)).size).toBe(PATCH_CALENDAR.length);
  });

  it("puts a game on the patch that had started, marking the first day as a boundary", () => {
    expect(patchOfGame(18, at("2026-11-12T20:00:00Z"))).toEqual({ patch: "18.6", boundary: false });
    expect(patchOfGame(18, at("2026-11-04T12:00:00-08:00"))).toEqual({ patch: "18.6", boundary: true });
    expect(patchOfGame(18, at("2026-11-03T23:59:00-08:00"))).toEqual({ patch: "18.5", boundary: false });
  });

  it("moves to the next patch only on its listed start (18.7 went live 2026-11-17)", () => {
    expect(patchOfGame(18, at("2026-11-16T20:00:00Z"))?.patch).toBe("18.6");
    expect(patchOfGame(18, at("2026-11-20T00:00:00Z"))).toEqual({ patch: "18.7", boundary: false });
  });

  it("never gives a patch of another set", () => {
    expect(patchOfGame(17, at("2026-11-12T00:00:00Z"))).toBeNull();
    expect(patchOfGame(18, at("2026-12-05T00:00:00Z"))?.patch).toBe("18.7");
    expect(patchOfGame(19, at("2026-12-05T00:00:00Z"))).toEqual({ patch: "19.1", boundary: false });
  });

  it("keeps raw copies for the current patch (current.json's, not the date's) and the one before it", () => {
    expect(rawKeepPatches("18.6")).toEqual(["18.5", "18.6"]);
    expect(rawKeepPatches("18.7")).toEqual(["18.6", "18.7"]);
    expect(rawKeepPatches("19.1")).toEqual(["18.7", "19.1"]);
    expect(rawKeepPatches("18.1")).toEqual(["18.1"]);
    // A patch listed as started but not yet named current does not push the current one out.
    expect(rawKeepPatches("18.6")).toEqual(["18.5", "18.6"]);
    const withNext = [...PATCH_CALENDAR, { set: 18, patch: "18.8", startsAt: "2026-11-25T00:00:00-08:00" }];
    expect(rawKeepPatches("18.7", withNext)).toEqual(["18.6", "18.7"]);
    expect(rawKeepPatches("18.9")).toEqual(["18.9"]);
  });
});
