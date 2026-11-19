import { afterEach, describe, expect, it, vi } from "vitest";
import { previewSet } from "@/lib/sets/preview";
import { currentPatch, currentSetNumber, getQueues, hasSetData } from "@/lib/sets";

const calendar = [
  { set: 18, patch: "18.6", startsAt: "2026-11-04T00:00:00-08:00" },
  { set: 19, patch: "19.1", startsAt: "2026-12-01T00:00:00-08:00" },
  { set: 19, patch: "19.2", startsAt: "2026-12-16T00:00:00-08:00" },
];
const has = (sets: number[]) => (n: number) => sets.includes(n);

describe("previewSet (PREVIEW_SET)", () => {
  it("picks a set with files and its first calendar patch", () => {
    expect(previewSet({ value: "19", vercelEnv: undefined, hasData: has([18, 19]), calendar })).toEqual({ setNumber: 19, patch: "19.1" });
    expect(previewSet({ value: " 19 ", vercelEnv: "preview", hasData: has([19]), calendar })).toEqual({ setNumber: 19, patch: "19.1" });
  });

  it("falls back to the set's .1 patch when the calendar does not list it", () => {
    expect(previewSet({ value: "20", vercelEnv: "development", hasData: has([20]), calendar })).toEqual({ setNumber: 20, patch: "20.1" });
  });

  it("is ignored in production", () => {
    expect(previewSet({ value: "19", vercelEnv: "production", hasData: has([19]), calendar })).toBeNull();
  });

  it("is ignored when unset, not a whole number, zero, or a set without files", () => {
    for (const value of [undefined, "", "19abc", "19.1", "-19", "0", "abc"]) {
      expect(previewSet({ value, vercelEnv: undefined, hasData: () => true, calendar })).toBeNull();
    }
    expect(previewSet({ value: "19", vercelEnv: undefined, hasData: has([18]), calendar })).toBeNull();
  });
});

describe("currentSetNumber with PREVIEW_SET", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("stays on current.json for a set with no files", () => {
    const live = currentPatch();
    vi.stubEnv("PREVIEW_SET", "999");
    expect(hasSetData(999)).toBe(false);
    expect(currentSetNumber()).toBe(live.setNumber);
    expect(currentPatch()).toEqual(live);
  });

  it("keeps current.json's patch when PREVIEW_SET names the live set", () => {
    const live = currentPatch();
    vi.stubEnv("PREVIEW_SET", String(live.setNumber));
    expect(currentPatch()).toEqual(live);
  });

  it("stays on the live set in production even for a set with files", () => {
    const live = currentPatch();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("PREVIEW_SET", String(live.setNumber));
    expect(currentSetNumber()).toBe(live.setNumber);
  });

  it("set 18 stays on its own files", () => {
    expect(hasSetData(18)).toBe(true);
    expect(Object.keys(getQueues().data).length).toBeGreaterThan(0);
  });
});
