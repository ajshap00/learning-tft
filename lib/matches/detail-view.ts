import type { AreaResult, GradeSummary } from "@/lib/rating/types";
import { lastRoundToStage } from "@/lib/riot/stage";
import type { SetLookup } from "@/lib/sets/lookup";
import type { StoredTrait, StoredUnit } from "./extract";
import { toGradeBrief, type GradeBrief } from "./rows";

/** One game with its full coaching grade and final board. Plain values, safe to send to the browser. */
export type GameDetail = {
  matchId: string;
  placement: number;
  level: number;
  /** Stage-round the player's game ended at, like "5-3". */
  lastStage: string;
  goldLeft: number;
  /** ISO date-time. */
  playedAt: string;
  queueLabel: string;
  grade: (GradeBrief & { areas: AreaResult[]; summary: GradeSummary }) | null;
  units: BoardUnitView[];
  /** Traits that were switched on, strongest first. */
  activeTraits: TraitView[];
};

export type BoardItemView = { id: string; name: string; imageUrl: string | null; isComponent: boolean };

export type BoardUnitView = {
  characterId: string;
  name: string;
  cost: number;
  stars: number;
  imageUrl: string | null;
  /** Names of the unit's traits. Empty without set details. */
  traits: string[];
  items: BoardItemView[];
};

export type TraitView = {
  id: string;
  name: string;
  numUnits: number;
  /** Units needed for the next step of this trait, or null when it is at its last step (or unknown). */
  nextAt: number | null;
};

export type StoredDetailRow = {
  matchId: string;
  placement: number;
  level: number;
  lastRound: number;
  goldLeft: number;
  units: StoredUnit[];
  traits: StoredTrait[];
  match: { playedAt: Date; queueId: number; setNumber: number };
  grade: { letter: string; overall: number; areas: unknown; summary: unknown } | null;
};

/** Builds the detail view. Names and pictures come from set data; a set with no files gives plain labels. */
export function toGameDetail(
  row: StoredDetailRow,
  lookup: SetLookup | null,
  queueLabel: (queueId: number) => string,
): GameDetail {
  const brief = toGradeBrief(row.grade);
  const units = row.units
    .map((unit): BoardUnitView => {
      const info = lookup?.unit(unit.characterId);
      return {
        characterId: unit.characterId,
        name: info?.name ?? "Unknown unit",
        cost: info?.cost ?? 0,
        stars: unit.stars,
        imageUrl: info?.imageUrl ?? null,
        traits: (info?.traits ?? [])
          .map((id) => lookup?.trait(id)?.name)
          .filter((name): name is string => Boolean(name)),
        items: unit.items.map((id) => {
          const item = lookup?.item(id);
          return {
            id,
            name: item?.name ?? "Unknown item",
            imageUrl: item?.imageUrl ?? null,
            isComponent: lookup ? lookup.isComponent(id) : false,
          };
        }),
      };
    })
    // Strongest units first: more stars, then higher cost.
    .sort((a, b) => b.stars - a.stars || b.cost - a.cost);

  const activeTraits = row.traits
    .filter((trait) => trait.tierCurrent > 0 && trait.numUnits > 0)
    .sort((a, b) => b.style - a.style || b.numUnits - a.numUnits)
    .map((trait) => {
      const info = lookup?.trait(trait.name);
      return {
        id: trait.name,
        name: info?.name ?? "Unknown trait",
        numUnits: trait.numUnits,
        nextAt: info?.breakpoints.find((n) => n > trait.numUnits) ?? null,
      };
    });

  return {
    matchId: row.matchId,
    placement: row.placement,
    level: row.level,
    lastStage: lastRoundToStage(row.lastRound).label,
    goldLeft: row.goldLeft,
    playedAt: row.match.playedAt.toISOString(),
    queueLabel: queueLabel(row.match.queueId),
    grade:
      brief && row.grade
        ? {
            ...brief,
            areas: row.grade.areas as AreaResult[],
            summary: row.grade.summary as GradeSummary,
          }
        : null,
    units,
    activeTraits,
  };
}
