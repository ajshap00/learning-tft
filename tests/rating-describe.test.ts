import { describe, expect, it } from "vitest";
import { AREA_INFO, GRADE_LIMITS, LETTER_LABELS } from "@/content/grading";
import { areaFactLine, notEnoughDataLine, placeText, strengthComparison } from "@/lib/rating/describe";
import { gradeGame } from "@/lib/rating/grade";
import type { GradedArea } from "@/lib/rating/types";
import { components, finished, input, player, roundOfStage, unit, units } from "./helpers/ratingFakes";

const BANNED = /\b(bad|wrong|rank|ranked|ranking|rating|mmr|elo)\b/i;

describe("detail screen wording", () => {
  it("writes a fact line with a number for every graded area", () => {
    const games = [
      player({ placement: 1, goldLeft: 40, units: [unit(4, 2, finished(3)), ...units(7, 3, 2)] }),
      player({ placement: 6, goldLeft: 12, lastRound: roundOfStage(4, 2), level: 7, units: [unit(1, 1, components(1)), ...units(6, 2, 1)] }),
    ];
    for (const me of games) {
      const areas = gradeGame(input(me)).areas.filter((a): a is GradedArea => a.status === "graded");
      expect(areas.length).toBe(5);
      for (const area of areas) {
        const line = areaFactLine(area);
        expect(line).toMatch(/\d/);
        expect(line).not.toMatch(BANNED);
      }
    }
  });

  it("compares team strength with the top 4 in percent", () => {
    expect(strengthComparison(64, 112.5)).toBe("about 57% as strong as");
    expect(strengthComparison(100, 100)).toBe("about 100% as strong as");
    expect(strengthComparison(107, 96.5)).toBe("about 11% stronger than");
  });

  it("words expected places, including ties", () => {
    expect(placeText(3)).toBe("3rd");
    expect(placeText(3.5)).toBe("3rd to 4th");
  });

  it("explains every 'not enough data' reason", () => {
    for (const reason of ["sparse-board", "no-lobby-data", "too-short"] as const) {
      expect(notEnoughDataLine(reason)).toMatch(/left out/);
    }
  });

  it("never uses banned words in area names, letter labels or limits", () => {
    const text = [
      ...Object.values(AREA_INFO).flatMap((a) => [a.name, a.measures]),
      ...Object.values(LETTER_LABELS),
      ...GRADE_LIMITS,
    ].join(" ");
    expect(text).not.toMatch(BANNED);
  });
});
