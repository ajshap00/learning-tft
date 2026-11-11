import {
  BOARD,
  ECONOMY,
  ITEMS,
  LETTER_CUTOFFS,
  LEVELLING,
  LOBBY_SIZE,
  SPARSE_BOARD_SLACK,
  TRAITS,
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
 * The six skill areas of the coaching grade (docs/rating-spec.md). Pure
 * functions: every number comes from config/rating.ts.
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
 * Scores are kept unrounded here so the overall grade matches the spec's
 * worked examples; gradeGame rounds them to one decimal for display. The
 * letter is always taken from the rounded score, so it matches what is shown.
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
  const multipliers = BOARD.starMultipliers;
  const index = Math.min(Math.max(unit.stars, 1), multipliers.length) - 1;
  return unit.cost * multipliers[index];
}

export function boardValue(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + unitValue(unit), 0);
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

/** Trait points expected at a final level. */
export function expectedTraitPoints(level: number): number {
  const table = TRAITS.expectedPointsByLevel;
  const levels = Object.keys(table).map(Number).sort((a, b) => a - b);
  if (level < levels[0]) return TRAITS.expectedPointsBelowTable;
  const highest = levels[levels.length - 1];
  return table[Math.min(level, highest)];
}

/** Level expected by a stage, or null when there is no expectation (stage 1). */
export function expectedLevel(stage: number): number | null {
  const table = LEVELLING.expectedLevelByStage;
  const stages = Object.keys(table).map(Number).sort((a, b) => a - b);
  if (stage < stages[0]) return null;
  return table[Math.min(stage, stages[stages.length - 1])];
}

// ---------------------------------------------------------------- areas

/** Result: 1st = 100, last = 0. */
export function scoreResult(input: GradeInput): AreaResult {
  const { placement } = input.player;
  return graded("result", ((LOBBY_SIZE - placement) / (LOBBY_SIZE - 1)) * 100, { placement });
}

/** Board strength: final board value against the median of the lobby's top-4 boards. */
export function scoreBoard(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("board", "sparse-board");
  const topBoards = input.lobby
    .filter((board) => board.placement <= BOARD.comparePlacements && !isSparseBoard(board))
    .map((board) => boardValue(board.units));
  const top4Median = median(topBoards);
  if (!(top4Median > 0)) return notEnoughData("board", "no-lobby-data");
  const value = boardValue(input.player.units);
  return graded("board", (value / top4Median) * BOARD.matchMedianScore, {
    boardValue: value,
    top4Median,
  });
}

/** Items: loose components, a full carry, and how widely finished items are spread. */
export function scoreItems(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("items", "sparse-board");
  const { units } = input.player;
  const looseComponents = units.reduce(
    (sum, unit) => sum + unit.items.filter((item) => item.isComponent).length,
    0,
  );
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

/** Traits: active trait points against the number expected at the final level. */
export function scoreTraits(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("traits", "sparse-board");
  const { level, traits } = input.player;
  const points = traits.reduce((sum, trait) => sum + (TRAITS.stylePoints[trait.style] ?? 0), 0);
  const inactiveTraits = traits.filter((trait) => trait.numUnits > 0 && trait.tierCurrent === 0).length;
  const inactivePenalty =
    Math.max(0, inactiveTraits - TRAITS.freeInactiveTraits) * TRAITS.inactiveTraitPenalty;
  const expectedPoints = expectedTraitPoints(level);
  const base = clamp((points / expectedPoints) * TRAITS.matchExpectedScore);
  return graded("traits", base - inactivePenalty, {
    level,
    points,
    expectedPoints,
    inactiveTraits,
    inactivePenalty,
  });
}

/** Economy: gold left unspent at the end. The winner is never penalised. */
export function scoreEconomy(input: GradeInput): AreaResult {
  const { goldLeft, placement } = input.player;
  const facts = { goldLeft, placement };
  if (placement === 1) return graded("economy", ECONOMY.winnerScore, facts);
  const band = ECONOMY.bands.find((b) => goldLeft <= b.maxGold);
  return graded("economy", band ? band.score : ECONOMY.overflowScore, facts);
}

/** Levelling: final level against the level expected for the stage reached. */
export function scoreLevelling(input: GradeInput): AreaResult {
  const stage = stageOf(input);
  const expected = expectedLevel(stage);
  if (expected === null) return notEnoughData("levelling", "too-short");
  const { level } = input.player;
  const below = Math.max(0, expected - level);
  const score = LEVELLING.scoreByLevelsBelow[below] ?? 0;
  return graded("levelling", score, { level, expectedLevel: expected, stage });
}

export const AREA_SCORERS: Record<AreaKey, (input: GradeInput) => AreaResult> = {
  result: scoreResult,
  board: scoreBoard,
  items: scoreItems,
  traits: scoreTraits,
  economy: scoreEconomy,
  levelling: scoreLevelling,
};
