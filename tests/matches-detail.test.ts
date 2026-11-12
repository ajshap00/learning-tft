import { describe, expect, it } from "vitest";
import { toGameDetail, type StoredDetailRow } from "@/lib/matches/detail-view";
import { toPlayerMatchRecord } from "@/lib/matches/extract";
import { gradeStoredGame } from "@/lib/matches/grading";
import { getSetLookup } from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const raw = fixture as RiotMatchDto;
const lookup = getSetLookup(raw.info.tft_set_number);
const record = toPlayerMatchRecord(raw, LINKED_PUUID)!;
const grade = gradeStoredGame({ raw, setNumber: raw.info.tft_set_number }, LINKED_PUUID, getSetLookup)!;

function row(withGrade = true): StoredDetailRow {
  return {
    matchId: raw.metadata.match_id,
    ...record,
    match: { playedAt: new Date(raw.info.game_datetime), queueId: raw.info.queue_id, setNumber: raw.info.tft_set_number },
    grade: withGrade
      ? { letter: grade.letter, overall: grade.overall, areas: grade.areas, summary: grade.summary }
      : null,
  };
}

describe("toGameDetail", () => {
  const detail = toGameDetail(row(), lookup, () => "Ranked");

  it("carries the game, its grade and the board", () => {
    expect(detail.placement).toBe(record.placement);
    expect(detail.lastStage).toMatch(/^\d-\d$/);
    expect(detail.queueLabel).toBe("Ranked");
    expect(detail.grade?.letter).toBe(grade.letter);
    expect(detail.grade?.areas).toHaveLength(6);
    expect(detail.units).toHaveLength(record.units.length);
  });

  it("names every unit and item from set data, with pictures", () => {
    for (const { unit } of detail.units) {
      expect(unit.name).not.toBe("Unknown unit");
      expect(unit.splashUrl).toMatch(/^https:\/\/ddragon\.leagueoflegends\.com\//);
      expect(unit.portraitUrl).toMatch(/^\/sets\/\d+\/units\//);
    }
    for (const { items } of detail.units) {
      for (const item of items) expect(item.name).not.toBe("Unknown item");
    }
  });

  it("lists the strongest units first and only switched-on traits", () => {
    const order = detail.units.map((u) => u.stars * 10 + u.unit.cost);
    expect(order).toEqual([...order].sort((a, b) => b - a));
    const active = record.traits.filter((t) => t.tierCurrent > 0 && t.numUnits > 0);
    expect(detail.activeTraits).toHaveLength(active.length);
  });

  it("has a null grade when the game has none", () => {
    expect(toGameDetail(row(false), lookup, () => "Ranked").grade).toBeNull();
  });

  it("uses plain labels when the set's files are missing", () => {
    const bare = toGameDetail(row(), null, () => "Ranked");
    expect(bare.units[0].unit.name).toBe("Unknown unit");
    expect(bare.units[0].unit.splashUrl).toBeNull();
  });

  it("never includes other players' names", () => {
    const text = JSON.stringify(detail);
    for (const p of raw.info.participants) {
      if (p.puuid !== LINKED_PUUID && p.riotIdGameName) expect(text).not.toContain(p.riotIdGameName);
    }
  });
});
