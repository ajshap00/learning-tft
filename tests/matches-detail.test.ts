import { describe, expect, it } from "vitest";
import { toGameDetail, type StoredDetailRow } from "@/lib/matches/detail-view";
import { toPlayerMatchRecord } from "@/lib/matches/extract";
import { gradeStoredGame } from "@/lib/matches/grading";
import { getSetLookup } from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const raw = fixture as RiotMatchDto;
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
  const detail = toGameDetail(row(), () => "Ranked");

  it("carries the game and its grade", () => {
    expect(detail.placement).toBe(record.placement);
    expect(detail.lastStage).toMatch(/^\d-\d$/);
    expect(detail.queueLabel).toBe("Ranked");
    expect(detail.grade?.letter).toBe(grade.letter);
    expect(detail.grade?.areas).toHaveLength(6);
  });

  it("has a null grade when the game has none", () => {
    expect(toGameDetail(row(false), () => "Ranked").grade).toBeNull();
  });

  it("never includes other players' names", () => {
    const text = JSON.stringify(detail);
    for (const p of raw.info.participants) {
      if (p.puuid !== LINKED_PUUID && p.riotIdGameName) expect(text).not.toContain(p.riotIdGameName);
    }
  });
});
