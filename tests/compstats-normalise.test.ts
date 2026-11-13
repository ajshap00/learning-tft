import { describe, expect, it } from "vitest";
import {
  NormaliseError,
  TRAIT_STRIDE,
  UNIT_STRIDE,
  decodeRaw,
  encodeRaw,
  keptFields,
  namesInMatch,
  normaliseMatch,
  rebuildKept,
  sampleSkipReason,
  trimRaw,
  type NameKey,
  type NameKind,
} from "@/lib/compstats/normalise";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";

/** In-memory stand-in for the RiotName table. */
function dictionary() {
  const ids = new Map<string, number>();
  const keys = new Map<number, NameKey>();
  const add = (kind: NameKind, apiName: string) => {
    const key = `${kind}:${apiName}`;
    if (!ids.has(key)) {
      ids.set(key, ids.size + 1);
      keys.set(ids.size, { kind, apiName });
    }
  };
  return {
    fill: (match: RiotMatchDto) => namesInMatch(match).forEach((n) => add(n.kind, n.apiName)),
    idOf: (kind: NameKind, apiName: string) => ids.get(`${kind}:${apiName}`) ?? 0,
    nameOf: (id: number) => keys.get(id),
    size: () => ids.size,
  };
}

const base = () => structuredClone(fixture) as RiotMatchDto;

/** The fixture with the awkward cases real games have: no items key, missing win and time, 3 items. */
function awkward(): RiotMatchDto {
  const match = base();
  const [a, b] = match.info.participants;
  delete a.units[0].itemNames;
  delete a.win;
  delete a.time_eliminated;
  b.units[0].itemNames = ["DA_X", "DA_Y", "DA_Z"];
  b.units = [...b.units, { ...b.units[0], character_id: "DA_NewUnit", itemNames: [] }];
  return match;
}

describe("normaliseMatch", () => {
  it.each([
    ["the fixture", base],
    ["awkward boards", awkward],
  ])("round-trips every kept field of %s through compact rows and the dictionary", (_label, make) => {
    const match = make();
    const dict = dictionary();
    dict.fill(match);
    const compact = normaliseMatch(match, dict.idOf);
    expect(rebuildKept(compact, dict.nameOf)).toEqual(keptFields(match));
  });

  it("packs 8 boards with fixed strides and no player IDs", () => {
    const match = base();
    const dict = dictionary();
    dict.fill(match);
    const compact = normaliseMatch(match, dict.idOf);
    expect(compact.boards).toHaveLength(8);
    expect(compact.boards.map((b) => b.seat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const p0 = match.info.participants[0];
    expect(compact.boards[0].units).toHaveLength(p0.units.length * UNIT_STRIDE);
    expect(compact.boards[0].traits).toHaveLength(p0.traits.length * TRAIT_STRIDE);
    expect(compact.boards[0].units.slice(0, UNIT_STRIDE)).toEqual([
      dict.idOf("unit", "DA_18_Morgana"), 2, 3, dict.idOf("item", "DA_LastWhisper"), 0, 0,
    ]);
    const text = JSON.stringify(compact);
    for (const p of match.info.participants) expect(text).not.toContain(p.puuid);
    expect(compact).toMatchObject({ matchId: "NA1_5676114372", setNumber: 18, queueId: 1100, endResult: "GameComplete" });
  });

  it("refuses to drop data: more than 3 items, a missing dictionary id, a bad number", () => {
    const tooMany = base();
    tooMany.info.participants[0].units[0].itemNames = ["a", "b", "c", "d"];
    const dict = dictionary();
    dict.fill(tooMany);
    expect(() => normaliseMatch(tooMany, dict.idOf)).toThrow(NormaliseError);
    expect(() => normaliseMatch(base(), () => 0)).toThrow(/no dictionary id/);
    const bad = base();
    bad.info.participants[0].level = 9.5;
    const d2 = dictionary();
    d2.fill(bad);
    expect(() => normaliseMatch(bad, d2.idOf)).toThrow(/level/);
  });

  it("lists each name once", () => {
    const names = namesInMatch(base());
    expect(new Set(names.map((n) => `${n.kind}:${n.apiName}`)).size).toBe(names.length);
    expect(names).toContainEqual({ kind: "item", apiName: "DA_LastWhisper" });
  });
});

describe("trimmed raw copy", () => {
  it("drops names, swaps PUUIDs for seats and keeps everything else", () => {
    const match = base();
    const trimmed = trimRaw(match) as RiotMatchDto;
    const text = JSON.stringify(trimmed);
    for (const p of match.info.participants) {
      expect(text).not.toContain(p.puuid);
      if (p.riotIdGameName) expect(text).not.toContain(`"${p.riotIdGameName}"`);
    }
    expect(text).not.toContain("riotIdGameName");
    expect(text).not.toContain("riotIdTagline");
    expect(trimmed.info.participants.map((p) => (p as unknown as { seat: number }).seat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const seatOf = new Map(match.info.participants.map((p, i) => [p.puuid, i]));
    expect(trimmed.metadata.participants).toEqual(match.metadata.participants.map((id) => seatOf.get(id)));
    expect(trimmed.info.participants[0].units).toEqual(match.info.participants[0].units);
    expect(trimmed.info.game_datetime).toBe(match.info.game_datetime);
    expect(match.info.participants[0].puuid).toBeTruthy(); // the input is not changed
  });

  it("gzips and reads back the same trimmed copy, smaller than the JSON", () => {
    const match = base();
    const bytes = encodeRaw(match);
    expect(decodeRaw(bytes)).toEqual(trimRaw(match));
    expect(bytes.length).toBeLessThan(JSON.stringify(match).length / 4);
  });

  it("rebuilds the compact rows from the raw copy alone", () => {
    const match = base();
    const back = decodeRaw(encodeRaw(match)) as RiotMatchDto;
    const dict = dictionary();
    dict.fill(match);
    expect(normaliseMatch(back, dict.idOf)).toEqual(normaliseMatch(match, dict.idOf));
  });
});

describe("sampleSkipReason", () => {
  const rules = { setNumber: 18, queueIds: new Set([1100]) };
  it("accepts a finished ranked game of the set", () => {
    expect(sampleSkipReason(base(), rules)).toBeNull();
  });
  it("names why a game is skipped", () => {
    const normal = base();
    normal.info.queue_id = 1090;
    expect(sampleSkipReason(normal, rules)).toBe("queue 1090");
    const old = base();
    old.info.tft_set_number = 17;
    expect(sampleSkipReason(old, rules)).toBe("set 17");
    const ended = base();
    ended.info.endOfGameResult = "Abort_TooFewPlayers";
    expect(sampleSkipReason(ended, rules)).toBe("ended Abort_TooFewPlayers");
  });
});
