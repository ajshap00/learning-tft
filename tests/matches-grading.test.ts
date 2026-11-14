import { describe, expect, it } from "vitest";
import { RATING_CONFIG_VERSION } from "@/config/rating";
import { gradeStoredGame } from "@/lib/matches/grading";
import { getSetLookup } from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const raw = fixture as RiotMatchDto;

describe("gradeStoredGame", () => {
  it("grades the linked player's stored game", () => {
    const grade = gradeStoredGame({ raw, setNumber: raw.info.tft_set_number }, LINKED_PUUID, getSetLookup);
    expect(grade?.configVersion).toBe(RATING_CONFIG_VERSION);
    expect(grade?.areas.find((a) => a.area === "gold")).toMatchObject({ status: "graded" });
  });

  it("leaves Gold out, not at full marks, when the stored game has no gold number", () => {
    const copy = structuredClone(raw);
    const me = copy.info.participants.find((p) => p.puuid === LINKED_PUUID)!;
    delete (me as { gold_left?: number }).gold_left;
    const grade = gradeStoredGame({ raw: copy, setNumber: copy.info.tft_set_number }, LINKED_PUUID, getSetLookup);
    expect(grade?.areas.find((a) => a.area === "gold")).toEqual({ area: "gold", status: "not-enough-data", reason: "not-recorded" });
  });

  it("skips games from a set whose files were never downloaded", () => {
    expect(gradeStoredGame({ raw, setNumber: 999 }, LINKED_PUUID, getSetLookup)).toBeNull();
  });

  it("skips games the player is not in", () => {
    expect(gradeStoredGame({ raw, setNumber: raw.info.tft_set_number }, "someone-else", getSetLookup)).toBeNull();
  });
});
