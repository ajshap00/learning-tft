import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { orderedOptions } from "@/lib/lessons/option-order";

const checks = TRACK_IDS.flatMap((track) => getLessons(track).flatMap((lesson) => lesson.checks));

describe("lesson check option order", () => {
  it("keeps every option and gives the same order every time", () => {
    for (const check of checks) {
      const once = orderedOptions(check);
      expect(once.map((o) => o.id).sort()).toEqual(check.options.map((o) => o.id).sort());
      expect(orderedOptions(check)).toEqual(once);
    }
  });

  it("spreads the right answer over the positions", () => {
    const counts: number[] = [];
    for (const check of checks) {
      const at = orderedOptions(check).findIndex((o) => o.id === check.correctOptionId);
      counts[at] = (counts[at] ?? 0) + 1;
    }
    expect(checks.length).toBeGreaterThan(20);
    for (const count of counts) expect((count ?? 0) / checks.length).toBeLessThanOrEqual(0.45);
  });
});
