import { describe, expect, it } from "vitest";
import { gradeGame } from "@/lib/rating/grade";
import { buildGradeInput } from "@/lib/rating/input";
import { getSetLookup } from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const match = fixture as RiotMatchDto;
const lookup = getSetLookup(match.info.tft_set_number)!;

describe("buildGradeInput on the sample match", () => {
  const input = buildGradeInput(match, LINKED_PUUID, lookup)!;
  const raw = match.info.participants.find((p) => p.puuid === LINKED_PUUID)!;

  it("copies the player's end-of-game numbers", () => {
    expect(input.player).toMatchObject({
      placement: raw.placement,
      level: raw.level,
      lastRound: raw.last_round,
      goldLeft: raw.gold_left,
    });
    expect(input.player.traits).toHaveLength(raw.traits.length);
  });

  it("resolves unit cost from set data, not Riot's rarity", () => {
    for (const [i, unit] of input.player.units.entries()) {
      expect(unit.cost).toBe(lookup.unit(raw.units[i].character_id)!.cost);
      expect(unit.stars).toBe(raw.units[i].tier);
    }
  });

  it("marks components and finished items", () => {
    const items = input.player.units.flatMap((u) => u.items);
    expect(items.length).toBe(raw.units.flatMap((u) => u.itemNames ?? []).length);
    for (const item of items) expect(item.isComponent).toBe(item.id.includes("_Component_"));
  });

  it("includes all 8 boards in the lobby, with numbers only", () => {
    expect(input.lobby.map((b) => b.placement).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const board of input.lobby) {
      expect(Object.keys(board).sort()).toEqual(["level", "placement", "units"]);
    }
  });

  it("returns null for a player who is not in the match", () => {
    expect(buildGradeInput(match, "someone-else", lookup)).toBeNull();
  });

  it("grades every player in the sample match without failing", () => {
    for (const participant of match.info.participants) {
      const grade = gradeGame(buildGradeInput(match, participant.puuid, lookup)!);
      expect(grade.overall).toBeGreaterThanOrEqual(0);
      expect(grade.overall).toBeLessThanOrEqual(100);
      expect(grade.areas).toHaveLength(5);
    }
  });
});
