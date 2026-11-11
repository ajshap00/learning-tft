import { describe, expect, it } from "vitest";
import { lastRoundToStage } from "@/lib/riot/stage";

describe("lastRoundToStage", () => {
  it.each([
    [1, "1-1"],
    [4, "1-4"],
    [5, "2-1"],
    [11, "2-7"],
    [12, "3-1"],
    [13, "3-2"],
    [19, "4-1"],
    [26, "5-1"],
    [28, "5-3"],
    [33, "6-1"],
    [37, "6-5"],
    [40, "7-1"],
  ])("round %i is %s", (round, label) => {
    expect(lastRoundToStage(round).label).toBe(label);
  });

  it("returns the stage and round as numbers", () => {
    expect(lastRoundToStage(13)).toEqual({ stage: 3, round: 2, label: "3-2" });
  });

  it.each([0, -1, 2.5, Number.NaN])("rejects %s", (round) => {
    expect(() => lastRoundToStage(round)).toThrow();
  });
});
