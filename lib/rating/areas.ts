import {
  GOLD,
  ITEMS,
  LETTER_CUTOFFS,
  LEVELLING,
  POSITIONING,
  SCOUTING,
  SPARSE_BOARD_SLACK,
  TEAM,
  UPGRADES,
} from "@/config/rating";
import { lastRoundToStage } from "@/lib/riot/stage";
import {
  boardStyle,
  boardValue,
  findMainCarry,
  findTank,
  finishedItems,
  holdsRandomItems,
  itemsOfKind,
  named,
  STANDARD_STYLE,
  unitUpgradeValue,
  unitValue,
  upgradeValue,
} from "./board";
import type {
  AreaFacts,
  AreaKey,
  AreaResult,
  BoardStyle,
  GradeInput,
  GradeLetter,
  GradeUnit,
  ItemPenalties,
  LobbyBoard,
  NotEnoughDataReason,
} from "./types";

export { boardValue, unitValue };

/**
 * The six subjects of the coaching grade (docs/rating-spec.md, version 4.2).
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

/** The expected-level table for a board style. */
function levelTable(style: BoardStyle): Readonly<Record<number, number>> {
  if (style.kind === "high-cost") return LEVELLING.highCostByStage;
  if (style.kind === "reroll" && style.rerollCost !== null) {
    return LEVELLING.rerollByCost[style.rerollCost] ?? LEVELLING.expectedLevelByStage;
  }
  return LEVELLING.expectedLevelByStage;
}

/** Level expected by a stage for a board style, or null when there is no expectation (stage 1). */
export function expectedLevel(stage: number, style: BoardStyle = STANDARD_STYLE): number | null {
  const table = levelTable(style);
  const stages = Object.keys(table).map(Number).sort((a, b) => a - b);
  if (stage < stages[0]) return null;
  return table[Math.min(stage, stages[stages.length - 1])];
}

/** The final board's style; a sparse board is read as standard (it is not a real final board). */
export function playerStyle(input: GradeInput): BoardStyle {
  return isSparseBoard(input.player) ? STANDARD_STYLE : boardStyle(input.player.units);
}

/** The lobby's usable top-4 boards (sparse boards are left out). */
export function topBoards(input: GradeInput): LobbyBoard[] {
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

/** The player's core: the most valuable distinct units on the board, by unit ID. */
export function coreUnitIds(units: GradeUnit[]): string[] {
  const ids: string[] = [];
  for (const unit of [...units].sort((a, b) => unitValue(b) - unitValue(a))) {
    if (!ids.includes(unit.characterId)) ids.push(unit.characterId);
    if (ids.length === SCOUTING.coreSize) break;
  }
  return ids;
}

// ---------------------------------------------------------------- subjects

/**
 * Gold: gold left unspent when the game ended (the only gold number Riot's
 * record has). The winner is never penalised. A missing number is left out
 * of the grade, not scored as 0 gold.
 */
export function scoreGold(input: GradeInput): AreaResult {
  const { goldLeft, placement } = input.player;
  if (goldLeft === null) return notEnoughData("gold", "not-recorded");
  const band = GOLD.bands.find((b) => goldLeft <= b.maxGold);
  const score = placement === 1 ? GOLD.winnerScore : band ? band.score : GOLD.overflowScore;
  return graded("gold", score, { goldLeft, placement });
}

/** Levelling: final level against the level expected for the stage reached and the board's style. */
export function scoreLevelling(input: GradeInput): AreaResult {
  const stage = stageOf(input);
  const style = playerStyle(input);
  const expected = expectedLevel(stage, style);
  if (expected === null) return notEnoughData("levelling", "too-short");
  const { level } = input.player;
  const score = LEVELLING.scoreByLevelsBelow[Math.max(0, expected - level)] ?? 0;
  return graded("levelling", score, { level, expectedLevel: expected, stage, style });
}

/** Upgrades: cost-weighted upgrade value of the final board against the median of the lobby's top 4. */
export function scoreUpgrades(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("upgrades", "sparse-board");
  const tops = topBoards(input);
  if (tops.length === 0) return notEnoughData("upgrades", "no-lobby-data");
  const value = upgradeValue(input.player.units);
  const top4 = median(tops.map((b) => upgradeValue(b.units)));
  const score =
    top4 > 0
      ? (value / top4) * UPGRADES.matchMedianScore
      : value > 0
        ? UPGRADES.noTopUpgrades.some
        : UPGRADES.noTopUpgrades.none;
  const best = [...input.player.units]
    .filter((u) => unitUpgradeValue(u) > 0)
    .sort((a, b) => unitUpgradeValue(b) - unitUpgradeValue(a) || unitValue(b) - unitValue(a))[0];
  return graded("upgrades", score, {
    upgradeValue: value,
    top4MedianUpgradeValue: top4,
    best: best ? named(best) : null,
  });
}

/** The main carry's damage items of the other damage type, when they count against it (ITEMS.wrongDamageFrom). */
function wrongDamageOf(carry: GradeUnit | null): AreaFacts["items"]["wrongDamage"] {
  if (!carry || (carry.damage !== "attack" && carry.damage !== "magic")) return null;
  const own = carry.damage;
  const other = own === "attack" ? "magic" : "attack";
  // A marksman deals its damage by attacking, so attack items never count against it.
  if (other === "attack" && carry.job === "marksman") return null;
  const damageItems = itemsOfKind(carry, "offensive");
  const wrong = damageItems.filter((item) => item.damage === other);
  if (wrong.length < ITEMS.wrongDamageFrom || damageItems.some((item) => item.damage === own)) return null;
  return { unit: carry.name ?? carry.characterId, damage: own, items: wrong.map((item) => item.name ?? item.id) };
}

function finishedCount(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + finishedItems(unit).length, 0);
}

/**
 * Items: item slots used against the top 4, a main carry with 3 finished
 * items whose damage items suit it, an itemized front line, items left on
 * low-value units, unbuilt parts, and defensive items stacked on a caster or
 * marksman (rating spec "Items").
 */
export function scoreItems(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("items", "sparse-board");
  const { units } = input.player;
  const carryRuleApplies = stageOf(input) >= ITEMS.fullCarryFromStage;
  const looseUnits = units.filter((unit) => unit.items.some((item) => item.isComponent));
  const looseComponents = units.reduce((sum, unit) => sum + unit.items.filter((item) => item.isComponent).length, 0);
  const finished = finishedCount(units);
  const tops = topBoards(input);
  const top4 = tops.length > 0 ? median(tops.map((b) => finishedCount(b.units))) : 0;

  const carry = findMainCarry(units);
  const carryItems = carry ? finishedItems(carry).length : 0;
  const wrongDamage = wrongDamageOf(carry);
  const frontLineDefensive = units
    .filter((unit) => unit !== carry && unit.side !== "back")
    .reduce((sum, unit) => sum + itemsOfKind(unit, "defensive").length, 0);
  // Only damage and defensive items: an emblem or tactician's item does its job on any unit.
  const parked = (unit: GradeUnit) => finishedItems(unit).filter((item) => item.kind === "offensive" || item.kind === "defensive");
  const lowValue = units
    .filter((unit) => unit !== carry && unit.stars === 1 && unit.cost > 0 && unit.cost <= ITEMS.lowValueMaxCost && !holdsRandomItems(unit))
    .filter((unit) => parked(unit).length > 0)
    .map((unit) => ({ unit: unit.name ?? unit.characterId, items: parked(unit).map((item) => item.name ?? item.id) }));
  const lowValueItems = lowValue.reduce((sum, entry) => sum + entry.items.length, 0);
  const wrongRole = units
    .filter(
      (unit) =>
        unit.side === "back" &&
        itemsOfKind(unit, "defensive").length >= ITEMS.wrongRoleItems &&
        itemsOfKind(unit, "offensive").length === 0,
    )
    .map((unit) => ({
      unit: unit.name ?? unit.characterId,
      items: itemsOfKind(unit, "defensive").map((item) => item.name ?? item.id),
    }));

  const late = (points: number) => (carryRuleApplies ? points : 0);
  const penalties: ItemPenalties = {
    fewItems: top4 > 0 ? clamp((1 - finished / top4) * ITEMS.fewItemsPenaltyScale, 0, ITEMS.fewItemsMaxPenalty) : 0,
    noFullCarry: late(Math.max(0, ITEMS.fullCarryItems - carryItems) * ITEMS.carryMissingItemPenalty),
    wrongDamage: wrongDamage ? ITEMS.wrongDamagePenalty : 0,
    noFrontLine: late(Math.max(0, ITEMS.frontLineItems - frontLineDefensive) * ITEMS.frontLineMissingPenalty),
    lowValue: late(Math.min(lowValueItems * ITEMS.lowValuePenalty, ITEMS.lowValueMaxPenalty)),
    looseComponents: looseComponents >= ITEMS.looseComponentsFrom ? looseComponents * ITEMS.looseComponentPenalty : 0,
    wrongRole: wrongRole.length * ITEMS.wrongRolePenalty,
  };
  const total = Object.values(penalties).reduce((sum, points) => sum + points, 0);
  const tank = findTank(units);
  return graded("items", ITEMS.startScore - total, {
    looseComponents,
    looseOn: looseUnits.map((unit) => unit.name ?? unit.characterId),
    unitsWithFinishedItems: units.filter((unit) => finishedItems(unit).length > 0).length,
    finishedItems: finished,
    top4MedianFinishedItems: top4,
    carry: carry ? named(carry) : null,
    carryItems,
    hasFullCarry: carryItems >= ITEMS.fullCarryItems,
    carryRuleApplies,
    wrongDamage,
    frontLineDefensive,
    hasFrontLine: frontLineDefensive >= ITEMS.frontLineItems,
    tank: tank ? named(tank) : null,
    lowValue,
    wrongRole,
    penalties,
  });
}

/**
 * Making the most of your team (key "positioning"): the place your final team's
 * strength predicted (its board value ranked among the lobby's usable final
 * boards) against the place you got. There are no board positions in Riot's
 * record, so this measures only the finish against board value.
 */
export function scorePositioning(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("positioning", "sparse-board");
  const others = input.lobby.filter((b) => b.placement !== input.player.placement && !isSparseBoard(b));
  if (others.length < 3) return notEnoughData("positioning", "no-lobby-data");
  const expected = expectedPlacement(
    boardValue(input.player.units),
    others.map((b) => boardValue(b.units)),
  );
  const { placement } = input.player;
  const score =
    placement === 1 ? POSITIONING.winnerScore : POSITIONING.matchScore + (expected - placement) * POSITIONING.perPlace;
  return graded("positioning", score, { placement, expectedPlacement: expected, boardsRanked: others.length + 1 });
}

/**
 * Contested units (key "scouting"): how many other usable final boards held
 * at least SCOUTING.contestedFrom of your core units. Sparse boards are left
 * out, as in every lobby comparison. It compares final boards only: it cannot
 * see who scouted or what the shops offered.
 */
export function scoreScouting(input: GradeInput): AreaResult {
  if (isSparseBoard(input.player)) return notEnoughData("scouting", "sparse-board");
  const core = coreUnitIds(input.player.units);
  if (core.length === 0) return notEnoughData("scouting", "sparse-board");
  const contesters = input.lobby.filter((b) => {
    if (b.placement === input.player.placement || isSparseBoard(b)) return false;
    const ids = new Set(b.units.map((u) => u.characterId));
    return core.filter((id) => ids.has(id)).length >= SCOUTING.contestedFrom;
  }).length;
  const table = SCOUTING.scoreByContesters;
  const coreNames = core.map((id) => input.player.units.find((u) => u.characterId === id)?.name ?? id);
  return graded("scouting", table[Math.min(contesters, table.length - 1)], { contesters, coreUnitIds: core, coreNames });
}

export const AREA_SCORERS: Record<AreaKey, (input: GradeInput) => AreaResult> = {
  gold: scoreGold,
  levelling: scoreLevelling,
  upgrades: scoreUpgrades,
  items: scoreItems,
  positioning: scorePositioning,
  scouting: scoreScouting,
};
