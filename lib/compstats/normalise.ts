import { gunzipSync, gzipSync } from "node:zlib";
import type { RiotMatchDto, RiotParticipantDto } from "@/lib/riot/types";

/**
 * Turns one Riot match into the sample's compact rows (milestone 4b,
 * docs/milestone-4b-schema.md) and a trimmed raw copy. Pure: no database, no
 * Riot calls. Names become dictionary ids through `idOf`; the dictionary
 * itself lives in the RiotName table.
 *
 * Packed layouts (one smallint array each, so a board row pays for two array
 * headers instead of nine):
 *   units  = [unit, stars, rarity, item1, item2, item3] per unit, 0 = empty slot
 *   traits = [trait, numUnits, style, tierCurrent, tierTotal] per trait
 * Unit and trait order is Riot's. Inactive traits are kept.
 *
 * No PUUID or name ever reaches the compact rows. The raw copy keeps every
 * field except riotIdGameName / riotIdTagline, with each PUUID replaced by
 * the player's seat (position in info.participants).
 */

export const UNIT_STRIDE = 6;
export const TRAIT_STRIDE = 5;
export const ITEM_SLOTS = 3;
/** Ids live in smallint columns. */
export const MAX_NAME_ID = 32_767;

export type NameKind = "unit" | "item" | "trait";
export type NameKey = { kind: NameKind; apiName: string };
export type IdOf = (kind: NameKind, apiName: string) => number;
export type NameOf = (id: number) => NameKey | undefined;

export type CompactBoard = {
  seat: number;
  placement: number;
  level: number;
  lastRound: number;
  goldLeft: number;
  timeEliminated: number | null;
  win: boolean | null;
  units: number[];
  traits: number[];
};

export type CompactMatch = {
  matchId: string;
  setNumber: number;
  setCoreName: string | null;
  queueId: number;
  gameType: string | null;
  endResult: string | null;
  dataVersion: string | null;
  /** info.game_datetime, ms. */
  playedAt: number;
  /** info.gameCreation, ms. */
  gameCreation: number | null;
  /** info.game_length, seconds. */
  gameLength: number | null;
  boards: CompactBoard[];
};

/** A match the normaliser cannot store without losing something. */
export class NormaliseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NormaliseError";
  }
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

function smallInt(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < -32_768 || value > 32_767) {
    throw new NormaliseError(`${field} is not a small whole number: ${String(value)}`);
  }
  return value;
}

/** Every unit, item and trait name in the match, once each, for filling the dictionary. */
export function namesInMatch(match: RiotMatchDto): NameKey[] {
  const seen = new Map<string, NameKey>();
  const add = (kind: NameKind, apiName: string) => seen.set(`${kind}\u0000${apiName}`, { kind, apiName });
  for (const p of match.info.participants) {
    for (const unit of p.units) {
      add("unit", unit.character_id);
      for (const item of unit.itemNames ?? []) add("item", item);
    }
    for (const trait of p.traits) add("trait", trait.name);
  }
  return [...seen.values()];
}

function checkedId(idOf: IdOf, kind: NameKind, apiName: string): number {
  if (typeof apiName !== "string" || !apiName) throw new NormaliseError(`a ${kind} has no name`);
  const id = idOf(kind, apiName);
  if (!Number.isInteger(id) || id < 1 || id > MAX_NAME_ID) {
    throw new NormaliseError(`no dictionary id for ${kind} ${apiName}`);
  }
  return id;
}

function packBoard(p: RiotParticipantDto, seat: number, idOf: IdOf): CompactBoard {
  const units: number[] = [];
  for (const unit of p.units) {
    const items = unit.itemNames ?? [];
    if (items.length > ITEM_SLOTS) {
      throw new NormaliseError(`a unit holds ${items.length} items (at most ${ITEM_SLOTS} fit)`);
    }
    const slots = items.map((item) => checkedId(idOf, "item", item));
    while (slots.length < ITEM_SLOTS) slots.push(0);
    units.push(checkedId(idOf, "unit", unit.character_id), smallInt(unit.tier, "unit tier"), smallInt(unit.rarity, "unit rarity"), ...slots);
  }
  const traits: number[] = [];
  for (const trait of p.traits) {
    traits.push(
      checkedId(idOf, "trait", trait.name),
      smallInt(trait.num_units, "trait num_units"),
      smallInt(trait.style, "trait style"),
      smallInt(trait.tier_current, "trait tier_current"),
      smallInt(trait.tier_total, "trait tier_total"),
    );
  }
  return {
    seat,
    placement: smallInt(p.placement, "placement"),
    level: smallInt(p.level, "level"),
    lastRound: smallInt(p.last_round, "last_round"),
    goldLeft: smallInt(p.gold_left, "gold_left"),
    timeEliminated: num(p.time_eliminated),
    win: typeof p.win === "boolean" ? p.win : null,
    units,
    traits,
  };
}

/** Compact rows for the match and all its boards. Throws NormaliseError when something would be lost. */
export function normaliseMatch(match: RiotMatchDto, idOf: IdOf): CompactMatch {
  const { info, metadata } = match;
  return {
    matchId: metadata.match_id,
    setNumber: smallInt(info.tft_set_number, "tft_set_number"),
    setCoreName: text(info.tft_set_core_name),
    queueId: smallInt(info.queue_id, "queue_id"),
    gameType: text(info.tft_game_type),
    endResult: text(info.endOfGameResult),
    dataVersion: text(metadata.data_version),
    playedAt: info.game_datetime,
    gameCreation: num(info.gameCreation),
    gameLength: num(info.game_length),
    boards: info.participants.map((p, seat) => packBoard(p, seat, idOf)),
  };
}

/**
 * The match with names removed and each PUUID replaced by its seat number:
 * participants get `seat` instead of `puuid`, and metadata.participants
 * lists seats in Riot's order. Everything else is kept as Riot sent it.
 */
export function trimRaw(match: RiotMatchDto): unknown {
  const copy = structuredClone(match) as RiotMatchDto & Record<string, unknown>;
  const seats = new Map(copy.info.participants.map((p, seat) => [p.puuid, seat]));
  copy.info.participants = copy.info.participants.map((p, seat) => {
    const rest: Record<string, unknown> = { ...p };
    delete rest.puuid;
    delete rest.riotIdGameName;
    delete rest.riotIdTagline;
    return { ...rest, seat } as unknown as RiotParticipantDto;
  });
  copy.metadata = {
    ...copy.metadata,
    participants: copy.metadata.participants.map((puuid) => seats.get(puuid) ?? -1) as unknown as string[],
  };
  return copy;
}

export function encodeRaw(match: RiotMatchDto): Buffer {
  return gzipSync(JSON.stringify(trimRaw(match)), { level: 9 });
}

export function decodeRaw(bytes: Uint8Array): unknown {
  return JSON.parse(gunzipSync(bytes).toString("utf8"));
}

/**
 * Every field the compact rows keep, read straight from a Riot match. The
 * round-trip test proves rebuildKept(normaliseMatch(m)) equals keptFields(m),
 * so the compact rows plus the dictionary lose nothing they claim to keep.
 */
export type KeptUnit = { characterId: string; stars: number; rarity: number; items: string[] };
export type KeptTrait = { name: string; numUnits: number; style: number; tierCurrent: number; tierTotal: number };
export type KeptBoard = Omit<CompactBoard, "units" | "traits"> & { units: KeptUnit[]; traits: KeptTrait[] };
export type KeptMatch = Omit<CompactMatch, "boards"> & { boards: KeptBoard[] };

export function keptFields(match: RiotMatchDto): KeptMatch {
  const { info, metadata } = match;
  return {
    matchId: metadata.match_id,
    setNumber: info.tft_set_number,
    setCoreName: text(info.tft_set_core_name),
    queueId: info.queue_id,
    gameType: text(info.tft_game_type),
    endResult: text(info.endOfGameResult),
    dataVersion: text(metadata.data_version),
    playedAt: info.game_datetime,
    gameCreation: num(info.gameCreation),
    gameLength: num(info.game_length),
    boards: info.participants.map((p, seat) => ({
      seat,
      placement: p.placement,
      level: p.level,
      lastRound: p.last_round,
      goldLeft: p.gold_left,
      timeEliminated: num(p.time_eliminated),
      win: typeof p.win === "boolean" ? p.win : null,
      units: p.units.map((u) => ({ characterId: u.character_id, stars: u.tier, rarity: u.rarity, items: [...(u.itemNames ?? [])] })),
      traits: p.traits.map((t) => ({
        name: t.name,
        numUnits: t.num_units,
        style: t.style,
        tierCurrent: t.tier_current,
        tierTotal: t.tier_total,
      })),
    })),
  };
}

function nameFor(nameOf: NameOf, id: number, kind: NameKind): string {
  const key = nameOf(id);
  if (!key || key.kind !== kind) throw new NormaliseError(`dictionary id ${id} is not a ${kind}`);
  return key.apiName;
}

/** Rebuilds the kept fields from compact rows and the dictionary. */
export function rebuildKept(compact: CompactMatch, nameOf: NameOf): KeptMatch {
  const { boards, ...match } = compact;
  return {
    ...match,
    boards: boards.map(({ units, traits, ...board }) => {
      const keptUnits: KeptUnit[] = [];
      for (let i = 0; i < units.length; i += UNIT_STRIDE) {
        const [unit, stars, rarity, ...slots] = units.slice(i, i + UNIT_STRIDE);
        keptUnits.push({
          characterId: nameFor(nameOf, unit, "unit"),
          stars,
          rarity,
          items: slots.filter((id) => id !== 0).map((id) => nameFor(nameOf, id, "item")),
        });
      }
      const keptTraits: KeptTrait[] = [];
      for (let i = 0; i < traits.length; i += TRAIT_STRIDE) {
        const [trait, numUnits, style, tierCurrent, tierTotal] = traits.slice(i, i + TRAIT_STRIDE);
        keptTraits.push({ name: nameFor(nameOf, trait, "trait"), numUnits, style, tierCurrent, tierTotal });
      }
      return { ...board, units: keptUnits, traits: keptTraits };
    }),
  };
}

/**
 * Why a fetched match is not a sample game, or null when it is: ranked
 * queue, the set being sampled, a standard game that finished.
 */
export function sampleSkipReason(
  match: RiotMatchDto,
  { setNumber, queueIds }: { setNumber: number; queueIds: ReadonlySet<number> },
): string | null {
  const { info } = match;
  if (!queueIds.has(info.queue_id)) return `queue ${info.queue_id}`;
  if (info.tft_set_number !== setNumber) return `set ${info.tft_set_number}`;
  const gameType = text(info.tft_game_type);
  if (gameType !== null && gameType !== "standard") return `game type ${gameType}`;
  const end = text(info.endOfGameResult);
  if (end !== null && end !== "GameComplete") return `ended ${end}`;
  if (info.participants.length !== 8) return `${info.participants.length} players`;
  return null;
}
