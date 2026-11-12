import type { Catalog, TraitView, UnitView } from "@/lib/sets/catalog";
import { byTier, tierAt, type ActiveTier, type TraitTier } from "@/lib/sets/tiers";

/**
 * Example boards that are easy to build, picked from the set's catalogue by
 * data only (never by name): each is built around one trait with many cheap
 * members, mixing melee and ranged units. Easy to build, not "the best": the
 * site has no data on which teams are strongest.
 */

/** Members costing this much or less count as cheap. */
export const STARTER_MAX_COST = 3;
/** Board columns and the rows the picture uses: front row 0, back row 3. */
const COLS = 7;
const FRONT_ROW = 0;
const BACK_ROW = 3;
/** Most units on one example board (a full front or back row). */
const MAX_UNITS = COLS;

export type StarterPiece = { unit: UnitView; row: number; col: number };
export type StarterTrait = {
  id: string;
  name: string;
  iconUrl: string | null;
  count: number;
  breakpoint: number;
  /** The badge colour at this count, and the trait's steps with theirs. */
  tier: TraitTier;
  breakpoints: number[];
  tiers?: ActiveTier[];
};
export type StarterBoard = {
  trait: { id: string; name: string; iconUrl: string | null };
  pieces: StarterPiece[];
  /** Traits the board switches on, brightest tier first (as the game orders them); the board's own trait among them. */
  active: StarterTrait[];
};

const pictured = (u: UnitView) => Boolean(u.portraitUrl || u.splashUrl);
const hasTrait = (u: UnitView, traitId: string) => u.traits.some((t) => t.id === traitId);
const byCost = (a: UnitView, b: UnitView) => a.cost - b.cost || a.name.localeCompare(b.name);

/** Cheap units in a row, centred. */
function placeRow(units: UnitView[], row: number): StarterPiece[] {
  const start = Math.floor((COLS - units.length) / 2);
  return units.map((unit, i) => ({ unit, row, col: start + i }));
}

/** Traits switched on by these units (each unit counted once per trait). */
export function activeTraits(units: UnitView[], traits: TraitView[]): StarterTrait[] {
  const counts = new Map<string, number>();
  for (const unit of units) for (const t of unit.traits) counts.set(t.id, (counts.get(t.id) ?? 0) + 1);
  return traits
    .flatMap((trait): StarterTrait[] => {
      const count = counts.get(trait.id) ?? 0;
      const reached = trait.breakpoints.filter((b) => b <= count);
      if (reached.length === 0) return [];
      return [
        {
          id: trait.id,
          name: trait.name,
          iconUrl: trait.iconUrl,
          count,
          breakpoint: reached[reached.length - 1],
          tier: tierAt(trait, count),
          breakpoints: trait.breakpoints,
          ...(trait.tiers ? { tiers: trait.tiers } : {}),
        },
      ];
    })
    .sort(byTier);
}

function boardFor(trait: TraitView, catalog: Catalog): StarterBoard | null {
  const first = trait.breakpoints[0];
  if (!first || first < 2) return null;
  const members = catalog.units.filter((u) => pictured(u) && hasTrait(u, trait.id));
  const cheap = members.filter((u) => u.cost <= STARTER_MAX_COST).sort(byCost);
  // Mostly cheap, enough to switch the trait on, with both melee and ranged units.
  if (cheap.length < first || cheap.length * 2 <= members.length) return null;
  if (!cheap.some((u) => u.ranged) || !cheap.some((u) => !u.ranged)) return null;

  const size = Math.max(...trait.breakpoints.filter((b) => b <= Math.min(cheap.length, MAX_UNITS)));
  let picked = cheap.slice(0, size);
  // Keep a mix: swap the dearest pick for the cheapest unit of the missing kind.
  for (const ranged of [true, false]) {
    if (!picked.some((u) => u.ranged === ranged)) {
      const swap = cheap.find((u) => u.ranged === ranged);
      if (swap) picked = [...picked.slice(0, -1), swap].sort(byCost);
    }
  }
  const front = picked.filter((u) => !u.ranged);
  const back = picked.filter((u) => u.ranged);
  if (front.length === 0 || back.length === 0 || front.length > COLS || back.length > COLS) return null;
  return {
    trait: { id: trait.id, name: trait.name, iconUrl: trait.iconUrl },
    pieces: [...placeRow(front, FRONT_ROW), ...placeRow(back, BACK_ROW)],
    active: activeTraits(picked, catalog.traits),
  };
}

/**
 * Up to `limit` example boards, the trait with the most cheap members first.
 * A board sharing more than half its units with an earlier pick is skipped,
 * so the examples differ.
 */
export function starterBoards(catalog: Catalog, limit = 3): StarterBoard[] {
  const cheapCount = (trait: TraitView) =>
    catalog.units.filter((u) => hasTrait(u, trait.id) && u.cost <= STARTER_MAX_COST).length;
  const candidates = [...catalog.traits]
    .sort((a, b) => cheapCount(b) - cheapCount(a) || a.name.localeCompare(b.name))
    .map((trait) => boardFor(trait, catalog))
    .filter((board): board is StarterBoard => board !== null);
  const chosen: StarterBoard[] = [];
  for (const board of candidates) {
    if (chosen.length >= limit) break;
    const ids = new Set(board.pieces.map((p) => p.unit.id));
    const overlaps = chosen.some((c) => c.pieces.filter((p) => ids.has(p.unit.id)).length * 2 > ids.size);
    if (!overlaps) chosen.push(board);
  }
  return chosen;
}
