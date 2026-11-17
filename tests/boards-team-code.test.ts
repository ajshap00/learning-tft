import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { teamPlannerCode } from "@/lib/boards/team-code";

/*
 * The team code a player pastes into the game's Team Planner (lib/boards/team-code):
 * "02", ten 3-digit hex unit slots ("000" when empty), then the set's planner key.
 */

/** A real code from the game: seven units, in this order. */
const SAMPLE = {
  units: ["DA_18_Yorick", "DA_18_Leona", "DA_18_Sejuani", "DA_Karma18", "DA_18_Yunara", "DA_18_LeBlanc", "DA_18_Kayle"],
  codes: { DA_18_Yorick: 1082, DA_18_Leona: 1041, DA_18_Sejuani: 1063, DA_Karma18: 1031, DA_18_Yunara: 1083, DA_18_LeBlanc: 1040, DA_18_Kayle: 1034 },
  code: "0243a41142740743b41040a000000000TFTSet18",
};

describe("teamPlannerCode", () => {
  it("matches a code the game made", () => {
    expect(teamPlannerCode(SAMPLE.units, SAMPLE.codes, "TFTSet18")).toBe(SAMPLE.code);
  });

  it("gives no code when any unit has no planner code", () => {
    expect(teamPlannerCode([...SAMPLE.units, "DA_18_Lux_Fae"], SAMPLE.codes, "TFTSet18")).toBeNull();
  });

  it("gives no code for more than ten units (never a cut-short code)", () => {
    const units = Array.from({ length: 11 }, (_, i) => `U${i}`);
    const codes = Object.fromEntries(units.map((u, i) => [u, 1000 + i]));
    expect(teamPlannerCode(units.slice(0, 10), codes, "TFTSet18")).toMatch(/^02([0-9a-f]{3}){10}TFTSet18$/);
    expect(teamPlannerCode(units, codes, "TFTSet18")).toBeNull();
  });

  it("lists a repeated unit once, keeping the first order", () => {
    const repeated = [SAMPLE.units[0], ...SAMPLE.units, SAMPLE.units[3]];
    expect(teamPlannerCode(repeated, SAMPLE.codes, "TFTSet18")).toBe(SAMPLE.code);
  });

  it("gives no code for a planner code that does not fit three hex digits", () => {
    expect(teamPlannerCode(["A"], { A: 0x1000 }, "TFTSet18")).toBeNull();
    expect(teamPlannerCode(["A"], { A: 0 }, "TFTSet18")).toBeNull();
  });
});

describe("recommended boards' team codes", () => {
  const data = getRecommendedBoards(18);

  it("gives every board and every variation a full code", () => {
    expect(data?.boards.length ?? 0).toBeGreaterThan(0);
    for (const board of data?.boards ?? []) expect(board.teamCode, board.id).toMatch(/^02([0-9a-f]{3}){10}TFTSet18$/);
  });

  it("gives each variation its own code when its units differ", () => {
    for (const board of data?.boards ?? []) {
      for (const id of board.variants) {
        const variant = data?.boards.find((b) => b.id === id);
        if (variant && variant.pieces.map((p) => p.unit.id).sort().join() !== board.pieces.map((p) => p.unit.id).sort().join()) {
          expect(variant.teamCode, id).not.toBe(board.teamCode);
        }
      }
    }
  });
});
