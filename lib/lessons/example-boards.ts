import { damageFit } from "@/lib/game/item-fit";
import { earlyOrder, walkOrder, type ExampleBoard, type ExamplePiece } from "@/lib/boards/example-steps";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import type { StarterTrait } from "./starter-boards";

/**
 * What the lesson pictures take from an example board (lib/boards/examples):
 * pure helpers over plain data, safe in the browser. Each returns pieces of
 * one saved board (or its guide's early board) and never adds a unit, an
 * item or a space of its own. Names come from the data; none are written here.
 */

/** What each picture's "Picture of the game" label says it shows; the ones for mistake states say what is wrong. */
export const PICTURE_WHAT = {
  board: "a recommended board",
  units: "units from a recommended board",
  carry: "a recommended board's carry",
  tank: "a recommended board's tank",
  opening: "a recommended board's opening",
  swapped: "a recommended board, tank and carry swapped",
  lostFight: "a recommended board after a made-up lost fight",
  madeUpMoment: "made-up moment, a recommended board's units",
} as const;

/** The level the level-slots picture (components/lesson/visuals/LevelSlots) opens at: the usual stage 3 level. */
export const LEVEL_SLOTS_START = 6;

/** The small "Picture of the game" label: what a recommended-board picture shows, or the made-up fallback. */
export function boardLabel(board: Pick<ExampleBoard, "madeUp"> | null, what: string = PICTURE_WHAT.board): string {
  return board && !board.madeUp ? `Picture of the game · ${what}` : "Picture of the game · example board";
}

/** The final board's piece for a unit id. */
export function finalPiece(board: ExampleBoard, id: string | null): ExamplePiece | undefined {
  return id ? board.final.pieces.find((p) => p.unit.id === id) : undefined;
}

/** Switched-on traits as chips (components/lesson/visuals/TraitChips). */
export function traitChips(traits: DemoTrait[]): StarterTrait[] {
  return traits
    .filter((t) => t.active)
    .map((t) => ({
      id: t.id,
      name: t.name,
      iconUrl: t.iconUrl,
      count: t.count,
      breakpoint: [...t.breakpoints].reverse().find((b) => b <= t.count) ?? t.breakpoints[0],
      tier: t.tier,
      breakpoints: t.breakpoints,
      ...(t.tiers ? { tiers: t.tiers } : {}),
    }));
}

/**
 * Whether two board spaces touch, on the board as components/game/HexBoard
 * draws it: every odd row sits half a space to the right, so a space in an
 * odd row touches the row above and below at its own column and the next
 * one, and a space in an even row at its own column and the one before.
 */
export function hexesTouch(a: { row: number; col: number }, b: { row: number; col: number }): boolean {
  if (a.row === b.row) return Math.abs(a.col - b.col) === 1;
  if (Math.abs(a.row - b.row) !== 1) return false;
  const shift = a.row % 2 === 1 ? 1 : -1;
  return b.col === a.col || b.col === a.col + shift;
}

/** A melee carry with the main tank on a space touching it, by the spaces our positioning rules give them (null when the board has no such pair). */
export function meleeCarryCover(board: ExampleBoard): { carry: ExamplePiece; tank: ExamplePiece } | null {
  const carry = finalPiece(board, board.carryId);
  const tank = finalPiece(board, board.tankId);
  if (!carry || !tank || carry.unit.ranged || carry === tank || !hexesTouch(carry, tank)) return null;
  return { carry, tank };
}

/** The carry stands in the back two rows and the tank in the front two, by the spaces our positioning rules give them. */
export function carryBehindTank(board: ExampleBoard): boolean {
  const carry = finalPiece(board, board.carryId);
  const tank = finalPiece(board, board.tankId);
  return Boolean(carry && tank && carry.unit.ranged && carry.row >= 2 && tank.row <= 1);
}

/**
 * For the trait tracker: a trait that switches on at 2 with at least 3 of
 * its units on the final board, and the board's units with those three
 * first (at most `max`). Null when the board has none.
 */
export function traitTrio(board: ExampleBoard, max = 6): { traitId: string; units: UnitView[] } | null {
  const trait = board.final.traits.find((t) => t.breakpoints[0] === 2 && t.count >= 3);
  if (!trait) return null;
  const members = board.final.pieces.filter((p) => p.unit.traits.some((r) => r.id === trait.id)).map((p) => p.unit);
  const others = board.final.pieces.map((p) => p.unit).filter((u) => !members.includes(u));
  return { traitId: trait.id, units: [...members.slice(0, 3), ...others].slice(0, max) };
}

/** The carry's saved items are all damage items that suit it, and the tank's all defensive. */
export function itemsMatchJobs(board: ExampleBoard): boolean {
  const carry = finalPiece(board, board.carryId);
  const tank = finalPiece(board, board.tankId);
  if (!carry || !tank) return false;
  return (
    carry.items.every((i) => i.statKind === "offensive" && damageFit(i, carry.unit) !== "mismatch") &&
    tank.items.every((i) => i.statKind === "defensive")
  );
}

/** One finished item and the two parts that make it. */
export type Build = { item: ItemView; parts: [ItemView, ItemView] };

/** The carry's saved items made from two pictured parts, with those parts (in the saved order). */
export function carryBuilds(board: ExampleBoard, components: readonly ItemView[]): Build[] {
  const carry = finalPiece(board, board.carryId);
  const part = (id: string) => components.find((c) => c.id === id && c.imageUrl);
  return (carry?.items ?? []).flatMap((item): Build[] => {
    const parts = item.recipe?.map((r) => part(r.id));
    return item.imageUrl && parts && parts[0] && parts[1] ? [{ item, parts: [parts[0], parts[1]] }] : [];
  });
}

/**
 * The tank, its saved build, its star level (the board's when it saves one
 * above 1 star, else 2 stars: saved boards give a star level only for 3-star
 * units), and whether that build covers health, armor and magic resist (a mix).
 */
export function tankBuild(board: ExampleBoard): { unit: UnitView; items: ItemView[]; stars: number; mixed: boolean } | null {
  const tank = finalPiece(board, board.tankId);
  if (!tank) return null;
  const words = new Set(tank.items.flatMap((i) => i.statWords ?? []));
  const stars = tank.stars > 1 ? tank.stars : 2;
  return { unit: tank.unit, items: tank.items, stars, mixed: ["health", "armor", "magic resist"].every((w) => words.has(w)) };
}

/** The guide's early holder's first item made from two different parts (else from two of one part), or null. */
export function openingItem(board: ExampleBoard): ItemView | null {
  const holder = board.early.pieces.find((p) => p.unit.id === board.holderId);
  const made = (holder?.items ?? []).filter((i) => i.recipe !== null && !i.isComponent);
  return made.find((i) => i.recipe![0].id !== i.recipe![1].id) ?? made[0] ?? null;
}

/** The early units in fill order, then the final units in the order the board's stage walk adds them: every unit the board uses. */
export function boardUnits(board: ExampleBoard): UnitView[] {
  return walkOrder(board).map((p) => p.unit);
}

/** Every member of these traits, once each (for lib/sets/trait-rows' trait cards). */
export function traitMembers(traits: DemoTrait[]): DemoTrait["members"] {
  const out = new Map<string, DemoTrait["members"][number]>();
  for (const m of traits.flatMap((t) => t.members)) if (!out.has(m.id)) out.set(m.id, m);
  return [...out.values()];
}

/**
 * What the practice round's coach plans take from a board's early board
 * (content/lessons/practice.ts): the item holder (ranged, so it can stand in
 * for "your ranged carry", in the back row), a melee unit in the front row, the other early units in fill
 * order, a 1-cost unit that is neither (for the upgrade task), and the
 * holder's first item made from two parts with those parts. Every unit
 * keeps its early space. Null when the early board lacks any of these.
 */
export function practiceUnits(board: ExampleBoard, components: readonly ItemView[], minCost = 1) {
  const order = earlyOrder(board);
  const ranged = order.find((p) => p.unit.id === board.holderId && p.unit.ranged && p.row === 3);
  // The coach's hints say "the front row" and "the back row": a melee unit in the front row, the holder in the back row.
  const melee = order.find((p) => !p.unit.ranged && p.row === 0);
  const item = openingItem(board);
  const parts = item?.recipe?.map((r) => components.find((c) => c.id === r.id));
  if (!ranged || !melee || !item || !parts?.[0] || !parts[1] || parts[0].id === parts[1].id) return null;
  const others = order.filter((p) => p !== ranged && p !== melee);
  const copy = others.find((p) => p.unit.cost === minCost);
  if (!copy || others.length < 2) return null;
  return { ranged, melee, others, copy, item, parts: [parts[0], parts[1]] as [ItemView, ItemView] };
}
