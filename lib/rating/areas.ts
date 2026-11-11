import {
  ECONOMY,
  EXECUTION,
  FLEXIBILITY,
  ITEMS,
  LETTER_CUTOFFS,
  SPARSE_BOARD_SLACK,
  TEAM,
} from "@/config/rating";
import { lastRoundToStage } from "@/lib/riot/stage";
import type {
  AreaFacts,
  AreaKey,
  AreaResult,
  GradeInput,
  GradeLetter,
  GradeUnit,
  LobbyBoard,
  NotEnoughDataReason,
} from "./types";

/**
 * The five skill areas of the coaching grade (docs/rating-spec.md, version 2).
 * Pure functions: every number comes from config/rating.ts.
 */

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/** One decimal place, so 22.375 → 22.4. */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** S, A, B, C or D for a 0–100 score. */
export function letterFor(score: number): GradeLetter {
  for (const cutoff of LETTER_CUTOFFS) {
    if (score >= cutoff.min) return cutoff.letter;
  }
  return "D";
}

/**
 * Scores are kept unrounded here so the overall grade is exact; gradeGame
 * rounds them to one decimal for display. The letter is always taken from the
 * rounded score, so it matches what is shown.
 */
function graded<K extends AreaKey>(area: K, rawScore: number, facts: AreaFacts[K]): AreaResult {
  const score = clamp(rawScore);
  return { area, status: "graded", score, letter: letterFor(round1(score)), facts } as AreaResult;
}

function notEnoughData(area: AreaKey, reason: NotEnoughDataReason): AreaResult {
  return { area, status: "not-enough-data", reason };
}

function stageOf(input: GradeInput): number {
  return lastRoundToStage(input.player.lastRound).stage;
}

// ---------------------------------------------------------------- helpers

export function unitValue(unit: GradeUnit): number {
  const multipliers = TEAM.starMultipliers;
  const index = Math.min(Math.max(unit.stars, 1), multipliers.length) - 1;
  return unit.cost * multipliers[index];
}

export function boardValue(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + unitValue(unit), 0);
}

/** Upgrades on a board: a 2-star counts 1, a 3-star counts 2. */
export function starPoints(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + Math.max(0, unit.stars - 1), 0);
}

export function median(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Fewer units than the level allows (minus some slack): not a real final board. */
export function isSparseBoard(board: Pick<LobbyBoard, "level" | "units">): boolean {
  return board.units.length < board.level - SPARSE_BOARD_SLACK;
}

/** Level expected by a stage, or null when there is no expectation (stage 1). */
export function expectedLevel(stage: number): number | null {
  const table = ECONOMY.expectedLevelByStage;
  const stages = Object.keys(table).map(Number).sort((a, b) => a - b);
  if (stage < stages[0]) return null;
  return table[Math.min(stage, stages[stages.length - 1])];
}

/** The lobby's usable top-4 boards (sparse boards are left out). */
function topBoards(input: GradeInput): LobbyBoard[] {
  return input.lobby.filter((board) => board.placement <= TEAM.comparePlacements && !isSparseBoard(board));
}

/**
 * Where a board's value ranks among the lobby's usable boards: 1 = strongest.
 * Ties share the average of their places.
 */
export function expectedPlacement(value: number, otherValues: number[]): number {
  const stronger = otherValues.filter((v) => v > value).length;
  const tied = otherValues.filter((v) => v === value).length;
  return 1 + stronger + tied / 2;
}

/** The player's core: the most valuable units on the board, by unit ID. */
export function coreUnitIds(units: GradeUnit[]): string[] {
  const ids: string[] = [];
  for (const unit of [...units].sort((a, b) => unitValue(b) - unitValue(a))) {
    if (!ids.includes(unit.characterId)) ids.push(unit.characterId);
    if (ids.length === FLEXIBILITY.coreSize) break;
  }
  return ids;
}

// ---------------------------------------------------------------- areas

/** Team strength: final board value against the median of the lobby's top-4 boards. */
export function scoreTeam(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("team", "sparse-board");
  const top4Median = median(topBoards(input).map((b) => boardValue(b.units)));
  if (!(top4Median > 0)) return notEnoughData("team", "no-lobby-data");
  const value = boardValue(input.player.units);
  return graded("team", (value / top4Median) * TEAM.matchMedianScore, { boardValue: value, top4Median });
}

/**
 * Economy: gold left unspent, level for the stage reached, and upgrades
 * (star points) against the top 4. Parts without data are left out and the
 * others share their weight.
 */
export function scoreEconomy(input: GradeInput): AreaResult {
  const { goldLeft, placement, level, units } = input.player;
  const stage = stageOf(input);

  const goldBand = ECONOMY.goldBands.find((b) => goldLeft <= b.maxGold);
  const gold = placement === 1 ? ECONOMY.winnerGoldScore : goldBand ? goldBand.score : ECONOMY.goldOverflowScore;

  const expected = expectedLevel(stage);
  const levelScore =
    expected === null ? null : (ECONOMY.levelScoreByLevelsBelow[Math.max(0, expected - level)] ?? 0);

  let points: number | null = null;
  let top4Points: number | null = null;
  let upgrades: number | null = null;
  if (!isSparseBoard(input.player)) {
    points = starPoints(units);
    const tops = topBoards(input);
    if (tops.length > 0) {
      top4Points = median(tops.map((b) => starPoints(b.units)));
      upgrades = top4Points > 0 ? clamp((points / top4Points) * ECONOMY.upgradesMatchScore) : points > 0 ? 100 : ECONOMY.upgradesMatchScore;
    }
  }

  const parts = { gold, level: levelScore, upgrades };
  let weighted = 0;
  let shares = 0;
  for (const key of ["gold", "level", "upgrades"] as const) {
    const value = parts[key];
    if (value === null) continue;
    weighted += value * ECONOMY.shares[key];
    shares += ECONOMY.shares[key];
  }
  return graded("economy", weighted / shares, {
    goldLeft,
    placement,
    level,
    expectedLevel: expected,
    stage,
    starPoints: points,
    top4MedianStarPoints: top4Points,
    parts,
  });
}

/** Items: loose components, a full carry, and how widely finished items are spread. */
export function scoreItems(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("items", "sparse-board");
  const { units } = input.player;
  const looseComponents = units.reduce((sum, unit) => sum + unit.items.filter((item) => item.isComponent).length, 0);
  const finishedPerUnit = units.map((unit) => unit.items.filter((item) => !item.isComponent).length);
  const unitsWithFinishedItems = finishedPerUnit.filter((count) => count > 0).length;
  const hasFullCarry = finishedPerUnit.some((count) => count >= ITEMS.fullCarryItems);
  const carryRuleApplies = stageOf(input) >= ITEMS.fullCarryFromStage;

  const penalties = {
    looseComponents: looseComponents * ITEMS.looseComponentPenalty,
    noFullCarry: carryRuleApplies && !hasFullCarry ? ITEMS.noFullCarryPenalty : 0,
    spread: unitsWithFinishedItems > ITEMS.spreadLimit ? ITEMS.spreadPenalty : 0,
  };
  const total = penalties.looseComponents + penalties.noFullCarry + penalties.spread;
  return graded("items", ITEMS.startScore - total, {
    looseComponents,
    unitsWithFinishedItems,
    hasFullCarry,
    carryRuleApplies,
    penalties,
  });
}

/**
 * Execution: the place your team's strength predicted (its rank among the
 * lobby's final boards) against the place you got. Finishing above the
 * prediction means the little things went well: positioning, scouting, saving health.
 */
export function scoreExecution(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("execution", "sparse-board");
  const others = input.lobby.filter((b) => b.placement !== input.player.placement && !isSparseBoard(b));
  if (others.length < 3) return notEnoughData("execution", "no-lobby-data");
  const expected = expectedPlacement(
    boardValue(input.player.units),
    others.map((b) => boardValue(b.units)),
  );
  const { placement } = input.player;
  const score = placement === 1 ? EXECUTION.winnerScore : EXECUTION.matchScore + (expected - placement) * EXECUTION.perPlace;
  return graded("execution", score, {
    placement,
    expectedPlacement: expected,
    boardsRanked: others.length + 1,
  });
}

/** Flexibility (one game): how many other players were building around the same core units. */
export function scoreFlexibility(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("flexibility", "sparse-board");
  const core = coreUnitIds(input.player.units);
  if (core.length === 0) return notEnoughData("flexibility", "sparse-board");
  const contesters = input.lobby.filter((b) => {
    if (b.placement === input.player.placement) return false;
    const ids = new Set(b.units.map((u) => u.characterId));
    return core.filter((id) => ids.has(id)).length >= FLEXIBILITY.contestedFrom;
  }).length;
  const table = FLEXIBILITY.scoreByContesters;
  return graded("flexibility", table[Math.min(contesters, table.length - 1)], { contesters, coreUnitIds: core });
}

export const AREA_SCORERS: Record<AreaKey, (input: GradeInput) => AreaResult> = {
  team: scoreTeam,
  economy: scoreEconomy,
  items: scoreItems,
  execution: scoreExecution,
  flexibility: scoreFlexibility,
};
