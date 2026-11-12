import type { Catalog, TraitView, UnitView } from "@/lib/sets/catalog";
import { activeTraits, type StarterTrait } from "./starter-boards";

/**
 * One example board shown three times, as it grows through a game: early
 * (cheap units sharing a trait, some upgraded), mid (the same core with the
 * weakest units swapped for mid-cost units that share traits) and late
 * (expensive units added). Picked from the set's catalogue by data only
 * (cost, traits, range), never by name. A made-up example, not advice.
 */

export type StageId = "early" | "mid" | "late";

export type StagePiece = {
  unit: UnitView;
  row: number;
  col: number;
  stars: number;
  /** Swapped in or added at this step. */
  added: boolean;
};

export type BoardStage = {
  id: StageId;
  pieces: StagePiece[];
  /** Units taken off the board at this step. */
  removed: UnitView[];
  /** Traits switched on at this step. */
  active: StarterTrait[];
  /** The unit holding the items: the dearest ranged unit, else the dearest unit. */
  carryId: string | null;
};

export type BoardStages = { trait: { id: string; name: string; iconUrl: string | null }; stages: BoardStage[] };

/** Costs used at each step, and how many units stand on the board. */
const EARLY_MAX_COST = 2;
const MID_COSTS = [3, 4];
const LATE_MIN_COST = 4;
const SIZES: Record<StageId, number> = { early: 4, mid: 6, late: 8 };
/** Units replaced at the mid and late steps (the rest are added). */
const SWAPS = 2;
/** Early units shown as 2-star (upgraded). */
const EARLY_UPGRADED = 2;

const COLS = 7;
/** Columns filled from the centre out. */
const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];

const pictured = (u: UnitView) => Boolean(u.portraitUrl || u.splashUrl);
const hasTrait = (u: UnitView, id: string) => u.traits.some((t) => t.id === id);
const shared = (u: UnitView, board: UnitView[]) =>
  u.traits.filter((t) => board.some((b) => b.id !== u.id && hasTrait(b, t.id))).length;
const byName = (a: UnitView, b: UnitView) => a.name.localeCompare(b.name);

/** Best next unit from `pool`: has the main trait, then shares most traits with the board. */
function bestFrom(pool: UnitView[], board: UnitView[], traitId: string, dearFirst: boolean, skip: UnitView[] = []): UnitView | undefined {
  const free = pool.filter((u) => ![...board, ...skip].some((b) => b.id === u.id));
  return free.sort(
    (a, b) =>
      Number(hasTrait(b, traitId)) - Number(hasTrait(a, traitId)) ||
      shared(b, board) - shared(a, board) ||
      (dearFirst ? b.cost - a.cost : a.cost - b.cost) ||
      byName(a, b),
  )[0];
}

/** The weakest units first: no main trait, then not upgraded, then cheapest. */
function weakestFirst(board: UnitView[], traitId: string, upgraded: Set<string>): UnitView[] {
  return [...board].sort(
    (a, b) =>
      Number(hasTrait(a, traitId)) - Number(hasTrait(b, traitId)) ||
      Number(upgraded.has(a.id)) - Number(upgraded.has(b.id)) ||
      a.cost - b.cost ||
      byName(a, b),
  );
}

/** Next step: replace the weakest `swaps` units, then add units until `size`. */
function grow(
  board: UnitView[],
  pool: UnitView[],
  size: number,
  traitId: string,
  upgraded: Set<string>,
): { units: UnitView[]; removed: UnitView[] } {
  const removed = weakestFirst(board, traitId, upgraded).slice(0, SWAPS);
  let units = board.filter((u) => !removed.includes(u));
  while (units.length < size) {
    const next = bestFrom(pool, units, traitId, true, removed);
    if (!next) break;
    units = [...units, next];
  }
  if (units.length < size) return { units: board, removed: [] };
  return { units, removed };
}

function early(trait: TraitView, cheap: UnitView[]): UnitView[] {
  let board: UnitView[] = [];
  while (board.length < SIZES.early) {
    const next = bestFrom(cheap, board, trait.id, false);
    if (!next) break;
    board = [...board, next];
  }
  return board;
}

/** Keep each staying unit on its space; new units take the free space nearest the centre of their row. */
function place(units: UnitView[], before: StagePiece[], stars: (u: UnitView) => number): StagePiece[] {
  const pieces: StagePiece[] = [];
  const taken = new Set<string>();
  for (const unit of units) {
    const was = before.find((p) => p.unit.id === unit.id);
    if (was) {
      pieces.push({ ...was, added: false });
      taken.add(`${was.row}-${was.col}`);
    }
  }
  for (const unit of units) {
    if (before.some((p) => p.unit.id === unit.id)) continue;
    const rows = unit.ranged ? [3, 2] : [0, 1];
    for (const row of rows) {
      const col = COL_ORDER.find((c) => !taken.has(`${row}-${c}`));
      if (col !== undefined && col < COLS) {
        taken.add(`${row}-${col}`);
        pieces.push({ unit, row, col, stars: stars(unit), added: true });
        break;
      }
    }
  }
  return pieces;
}

function carryOf(units: UnitView[]): string | null {
  const dear = (list: UnitView[]) => [...list].sort((a, b) => b.cost - a.cost || byName(a, b))[0];
  return (dear(units.filter((u) => u.ranged)) ?? dear(units))?.id ?? null;
}

function stagesFor(trait: TraitView, catalog: Catalog): BoardStages | null {
  const units = catalog.units.filter(pictured);
  const cheap = units.filter((u) => u.cost <= EARLY_MAX_COST);
  const midPool = units.filter((u) => MID_COSTS.includes(u.cost));
  const latePool = units.filter((u) => u.cost >= LATE_MIN_COST);

  const first = early(trait, cheap);
  if (first.length < SIZES.early) return null;
  const traitCount = first.filter((u) => hasTrait(u, trait.id)).length;
  if (traitCount < (trait.breakpoints[0] ?? Infinity)) return null;

  const upgraded = new Set(first.slice(0, EARLY_UPGRADED).map((u) => u.id));
  const mid = grow(first, midPool, SIZES.mid, trait.id, upgraded);
  if (mid.removed.length === 0) return null;
  const late = grow(mid.units, latePool, SIZES.late, trait.id, upgraded);
  if (late.removed.length === 0) return null;
  // Late must add at least one unit of the top cost bracket.
  if (!late.units.some((u) => u.cost >= LATE_MIN_COST && !mid.units.includes(u))) return null;

  const earlyPieces = place(first, [], (u) => (upgraded.has(u.id) ? 2 : 1));
  const midPieces = place(mid.units, earlyPieces, () => 1);
  const latePieces = place(late.units, midPieces, () => 1);
  if (latePieces.length !== late.units.length || midPieces.length !== mid.units.length) return null;

  const stage = (id: StageId, pieces: StagePiece[], removed: UnitView[], list: UnitView[]): BoardStage => ({
    id,
    pieces: id === "early" ? pieces.map((p) => ({ ...p, added: false })) : pieces,
    removed,
    active: activeTraits(list, catalog.traits),
    carryId: carryOf(list),
  });
  return {
    trait: { id: trait.id, name: trait.name, iconUrl: trait.iconUrl },
    stages: [
      stage("early", earlyPieces, [], first),
      stage("mid", midPieces, mid.removed, mid.units),
      stage("late", latePieces, late.removed, late.units),
    ],
  };
}

/** The example: the trait with the most cheap members that can grow through all three steps, or null. */
export function boardStages(catalog: Catalog): BoardStages | null {
  const cheapCount = (t: TraitView) => catalog.units.filter((u) => pictured(u) && hasTrait(u, t.id) && u.cost <= EARLY_MAX_COST).length;
  const traits = catalog.traits
    .filter((t) => (t.breakpoints[0] ?? 0) >= 2)
    .sort((a, b) => cheapCount(b) - cheapCount(a) || a.name.localeCompare(b.name));
  for (const trait of traits) {
    const result = stagesFor(trait, catalog);
    if (result) return result;
  }
  return null;
}
