import { baseName, toItemView, toUnitView, type Catalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { traitRows, type DemoTrait } from "@/lib/sets/trait-rows";

/**
 * Everything the Recommended boards page says about a board beyond the raw
 * facts in data/sets/<set>/meta-boards.json (which units, which items, where
 * they stand, which sites show it) is worked out here from the set
 * catalogue, in our own words. So it stays right after a refresh and never
 * copies a site's text. Pure: the caller passes the file and the lookup.
 */

/** Shape of data/sets/<set>/meta-boards.json, written by `npm run fetch-meta-boards`. */
export type MetaBoardsFile = {
  checkedOn: string;
  patch: string;
  sources: { name: string; url: string; how: "fetched" | "read by hand" }[];
  boards: {
    id: string;
    units: { unit: string; stars?: number; items: string[]; hex?: { row: number; col: number } }[];
    carry: string;
    seenOn: string[];
    popularity: number;
  }[];
};

/** A "Good first board" has a carry costing this much or less. */
export const GOOD_FIRST_MAX_CARRY_COST = 3;
const COLS = 7;
const ROWS = 4;
/** Traits shown in a board's trait list. */
const TRAIT_LIMIT = 8;

export type BoardPiece = { row: number; col: number; unit: UnitView; stars?: number; items: ItemView[] };
export type HeldItems = { unit: UnitView; items: ItemView[] };

export type BoardView = {
  id: string;
  name: string;
  goodFirst: boolean;
  popularity: number;
  pieces: BoardPiece[];
  /** Traits the units carry, switched-on first (lib/sets/trait-rows). */
  traits: DemoTrait[];
  /** How many traits are switched on: what a player has to keep track of. */
  activeTraitCount: number;
  carry: HeldItems;
  tank: HeldItems | null;
  howToPlay: string[];
  seenOn: string[];
};

/** The board's name: its top trait (or top two, to tell boards apart) and its carry. */
export function boardName(traitNames: string[], carryName: string, useTwo = false): string {
  const [first, second] = traitNames;
  if (!first) return `Built around ${carryName}`;
  return useTwo && second ? `${first} and ${second} with ${carryName}` : `${first} with ${carryName}`;
}

const listWords = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/**
 * Two or three short sentences on how to play the board, chosen by data: the
 * carry's cost picks the plan, then which items go where. Generic on purpose:
 * no patch numbers.
 */
export function howToPlay({
  carryName,
  carryCost,
  carryItems,
  tankName,
}: {
  carryName: string;
  carryCost: number;
  carryItems: string[];
  tankName: string | null;
}): string[] {
  const plan =
    carryCost <= 2
      ? `Stay at a low level and reroll for 3-star copies of ${carryName}, then level up once it has three stars.`
      : carryCost === 3
        ? `Buy every ${carryName} you see and get it to two stars early, then keep adding copies as you level.`
        : `Save gold and level up to find ${carryName}; hold strong two-star units in front until it arrives.`;
  const lines = [plan];
  if (carryItems.length > 0) lines.push(`Put ${listWords(carryItems)} on ${carryName}.`);
  if (tankName) lines.push(`Give the tank items to ${tankName} and stand it in the front row.`);
  return lines;
}

/**
 * Which boards get the "Good first board" mark: a carry costing
 * GOOD_FIRST_MAX_CARRY_COST or less, and the fewest switched-on traits to
 * keep track of among those boards (ties all get it).
 */
export function goodFirstBoardIds(boards: { id: string; carryCost: number; activeTraitCount: number }[]): Set<string> {
  const cheap = boards.filter((b) => b.carryCost > 0 && b.carryCost <= GOOD_FIRST_MAX_CARRY_COST);
  if (cheap.length === 0) return new Set();
  const fewest = Math.min(...cheap.map((b) => b.activeTraitCount));
  return new Set(cheap.filter((b) => b.activeTraitCount === fewest).map((b) => b.id));
}

/**
 * Where units stand when the source gave no spaces: melee units in the
 * front row, ranged in the back row, each row centred. A row with more than
 * seven spills into the row behind the front (or in front of the back).
 */
export function placeUnits<T extends { ranged: boolean }>(units: T[]): { row: number; col: number; unit: T }[] {
  const rows: T[][] = [[], [], [], []];
  for (const unit of units) {
    const [main, spill] = unit.ranged ? [3, 2] : [0, 1];
    (rows[main].length < COLS ? rows[main] : rows[spill]).push(unit);
  }
  return rows.flatMap((list, row) => {
    const start = Math.floor((COLS - list.length) / 2);
    return list.slice(0, COLS).map((unit, i) => ({ row, col: start + i, unit }));
  });
}

const onBoard = (hex: { row: number; col: number } | undefined) =>
  hex !== undefined && hex.row >= 0 && hex.row < ROWS && hex.col >= 0 && hex.col < COLS;

/** The page's view of every saved board whose units all resolve in the catalogue. */
export function toBoardViews(file: MetaBoardsFile, lookup: SetLookup, catalog: Catalog): BoardView[] {
  const drafts = file.boards
    .slice()
    .sort((a, b) => a.popularity - b.popularity)
    .flatMap((board) => {
      const units = board.units.map((u) => ({ entry: u, set: lookup.unit(u.unit) }));
      if (units.some((u) => !u.set)) return [];
      const views = units.map(({ entry, set }) => ({
        entry,
        view: toUnitView(set!, lookup),
        items: entry.items.flatMap((id) => {
          const item = lookup.item(id);
          return item ? [toItemView(item, lookup)] : [];
        }),
      }));
      const carry = views.find((v) => v.entry.unit === board.carry);
      if (!carry) return [];

      const allPlaced = views.every((v) => onBoard(v.entry.hex));
      const spots = allPlaced
        ? views.map((v) => ({ row: v.entry.hex!.row, col: v.entry.hex!.col, unit: v }))
        : placeUnits(views.map((v) => ({ ...v, ranged: v.view.ranged }))).map((p) => ({ ...p, unit: p.unit }));
      const pieces: BoardPiece[] = spots.map(({ row, col, unit: v }) => ({
        row,
        col,
        unit: v.view,
        ...(v.entry.stars ? { stars: v.entry.stars } : {}),
        items: v.items,
      }));

      const traits = traitRows(
        views.map((v) => v.view),
        catalog.traits,
        catalog.units,
        TRAIT_LIMIT,
      );
      const active = traits.filter((t) => t.active);
      const tankView = views.find((v) => v !== carry && v.items.length > 0 && !v.view.ranged) ?? null;
      const carryName = baseName(carry.view.name);
      const tankName = tankView ? baseName(tankView.view.name) : null;
      return [
        {
          board,
          carryName,
          carryCost: carry.view.cost,
          traitNames: active.map((t) => t.name),
          view: {
            id: board.id,
            popularity: board.popularity,
            pieces,
            traits,
            activeTraitCount: active.length,
            carry: { unit: carry.view, items: carry.items },
            tank: tankView ? { unit: tankView.view, items: tankView.items } : null,
            howToPlay: howToPlay({
              carryName,
              carryCost: carry.view.cost,
              carryItems: carry.items.map((i) => i.name),
              tankName,
            }),
            seenOn: board.seenOn,
          },
        },
      ];
    });

  const good = goodFirstBoardIds(
    drafts.map((d) => ({ id: d.board.id, carryCost: d.carryCost, activeTraitCount: d.view.activeTraitCount })),
  );
  const oneTraitNames = drafts.map((d) => boardName(d.traitNames, d.carryName));
  return drafts.map((d, i) => {
    // Two boards with the same short name get their second trait too.
    const clash = oneTraitNames.some((name, j) => j !== i && name === oneTraitNames[i]);
    return { ...d.view, name: boardName(d.traitNames, d.carryName, clash), goodFirst: good.has(d.board.id) };
  });
}
