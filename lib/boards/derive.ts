import { baseName, toItemView, toUnitView, type Catalog, type ItemView, type TraitRef, type UnitView } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { traitRows, type DemoTrait } from "@/lib/sets/trait-rows";
import { factLines, playSteps, spacesOf, traitCounts, type PlayStep, type StyleFacts, type TipInput, type TipUnit } from "./tips";

export type { PlayStep } from "./tips";

/**
 * Everything the Recommended boards page says about a board beyond the raw
 * facts in data/sets/<set>/meta-boards.json (which units, which items, where
 * they stand, which sites show it, and the source guide's structured
 * fields) is worked out here and in ./tips from the set catalogue, in our
 * own words. So it stays right after a refresh and never copies a site's
 * text. Pure: the caller passes the file, the lookup and the rules.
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
    /** The source guide's structured facts (scripts/lib/meta-boards.mjs `resolveGuide`). */
    guide?: GuideFacts;
    /** The level the board rerolls at, from another source's tag. */
    rollLevel?: { level: number; from: string };
  }[];
};

export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type GuideFacts = {
  from: string;
  style: StyleFacts | null;
  difficulty: Difficulty | null;
  early: { unit: string; holdsItems?: true }[];
  lateUpgrades: ({ unit: string; replaces: string } | { unit: string; atLevel: number })[];
  carousel: string[];
  augmentKinds: string[];
  /** Units of the source's board left off ours (not in the catalogue, like summons). */
  leftOut: string[];
};

/** The rules the tips use (data/rules.json). */
export type TipRules = { copiesForThreeStar?: number; maxInterestGold?: number };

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
  /** The level the full board needs: team spaces its units fill (a unit can take more than one). */
  level: number;
  carry: HeldItems;
  tank: HeldItems | null;
  /** "How to play it": Plan, Early, Middle, Late (steps with nothing true to say are left out). */
  steps: PlayStep[];
  /** Carousel and augment-kind lines, when the guide gives them. */
  facts: string[];
  /** The source guide's difficulty, or null. */
  difficulty: Difficulty | null;
  /** What the steps were built from, for `checkTips`. */
  tipInput: TipInput;
};

/** The board's name: its top trait (or top two, to tell boards apart) and its carry. */
export function boardName(traitNames: string[], carryName: string, useTwo = false): string {
  const [first, second] = traitNames;
  if (!first) return `Built around ${carryName}`;
  return useTwo && second ? `${first} and ${second} with ${carryName}` : `${first} with ${carryName}`;
}

/**
 * Fallback for boards without a source difficulty: which get the "Good
 * first board" mark: a carry costing GOOD_FIRST_MAX_CARRY_COST or less, and
 * the fewest switched-on traits to keep track of among those boards (ties
 * all get it).
 */
export function goodFirstBoardIds(boards: { id: string; carryCost: number; activeTraitCount: number }[]): Set<string> {
  const cheap = boards.filter((b) => b.carryCost > 0 && b.carryCost <= GOOD_FIRST_MAX_CARRY_COST);
  if (cheap.length === 0) return new Set();
  const fewest = Math.min(...cheap.map((b) => b.activeTraitCount));
  return new Set(cheap.filter((b) => b.activeTraitCount === fewest).map((b) => b.id));
}

/**
 * Where units stand when the source gave no spaces, laid out like a real
 * board. Front row: melee units in a centred block, the sturdiest (dearest
 * melee unit that is not the carry) in the middle and the rest alternating
 * right and left of it, a melee carry right beside it. Back row: ranged
 * units in one block from a corner, the carry in the corner and the others
 * next to it, dearest first (centred when the carry is melee). More than
 * seven spill into the row behind the front (or in front of the back).
 * Deterministic: ties keep the input order.
 */
export function placeUnits<T extends { ranged: boolean; cost?: number; carry?: boolean }>(
  units: T[],
): { row: number; col: number; unit: T }[] {
  const byCost = (list: T[]) =>
    list
      .map((unit, i) => ({ unit, i }))
      .sort((a, b) => (b.unit.cost ?? 0) - (a.unit.cost ?? 0) || a.i - b.i)
      .map((x) => x.unit);
  const melee = units.filter((u) => !u.ranged);
  const ranged = units.filter((u) => u.ranged);

  // Front: the sturdiest first, a melee carry next, then the rest by cost.
  const meleeCarry = melee.filter((u) => u.carry);
  const meleeOthers = byCost(melee.filter((u) => !u.carry));
  const front = meleeOthers.length > 0 ? [meleeOthers[0], ...meleeCarry, ...meleeOthers.slice(1)] : meleeCarry;
  // Back: the carry first (into the corner), then the rest by cost.
  const rangedCarry = ranged.filter((u) => u.carry);
  const back = [...rangedCarry, ...byCost(ranged.filter((u) => !u.carry))];

  const out: { row: number; col: number; unit: T }[] = [];
  /**
   * Centred block, filled middle-out: the first unit on the middle space,
   * then either side in turn (right first for an odd count, left first for
   * an even one, so the block stays whole).
   */
  const centred = (list: T[], row: number) => {
    const start = Math.floor((COLS - list.length) / 2);
    const even = list.length % 2 === 0;
    const centre = start + (even ? list.length / 2 : (list.length - 1) / 2);
    const first = even ? -1 : 1;
    list.forEach((unit, i) => {
      const step = Math.ceil(i / 2);
      const col = i === 0 ? centre : i % 2 === 1 ? centre + first * step : centre - first * step;
      out.push({ row, col, unit });
    });
  };
  const fromCorner = (list: T[], row: number) => list.forEach((unit, i) => out.push({ row, col: i, unit }));

  centred(front.slice(0, COLS), 0);
  if (front.length > COLS) centred(front.slice(COLS, COLS * 2), 1);
  const backLay = rangedCarry.length > 0 ? fromCorner : centred;
  backLay(back.slice(0, COLS), 3);
  if (back.length > COLS) backLay(back.slice(COLS, COLS * 2), 2);
  return out;
}

const onBoard = (hex: { row: number; col: number } | undefined) =>
  hex !== undefined && hex.row >= 0 && hex.row < ROWS && hex.col >= 0 && hex.col < COLS;

/** Words in game text that mean a unit, trait step or item changes team size or slots. */
const TEAM_SIZE_WORDS = /team slot|team size/i;
const SLOTS = /takes up (\d+) team slots?/i;
const TRAIT_BONUS = /grants \+(\d+) to the (.+?) trait/i;
const EMBLEM = /^(.+) Emblem$/;

/**
 * What a unit's own trait changes, read from the game's trait text (a trait
 * only that unit carries): the team spaces it takes ("takes up 2 team
 * slots") and extra count it adds to another trait ("grants +2 to the X
 * trait"). Text about slots or team size that does not read is returned in
 * `unread`, so `checkTips` fails rather than a level being wrong.
 */
export function unitEffects(
  unit: { name: string; traits: TraitRef[] },
  traits: Catalog["traits"],
): { slots: number; bonus: Record<string, number>; unread: string[] } {
  let slots = 1;
  const bonus: Record<string, number> = {};
  const unread: string[] = [];
  for (const ref of unit.traits) {
    const trait = traits.find((t) => t.id === ref.id);
    if (!trait || trait.unitIds.length !== 1) continue;
    const text = trait.summary ?? "";
    const wide = SLOTS.exec(text);
    if (wide) slots = Number(wide[1]);
    const extra = TRAIT_BONUS.exec(text);
    const target = extra ? traits.find((t) => t.name.toLowerCase() === extra[2].trim().toLowerCase()) : undefined;
    if (extra && target) bonus[target.id] = (bonus[target.id] ?? 0) + Number(extra[1]);
    if ((TEAM_SIZE_WORDS.test(text) && !wide) || (extra && !target)) unread.push(`${trait.name}'s text on ${baseName(unit.name)}`);
  }
  return { slots, bonus, unread };
}

/**
 * Traits a unit gains from the emblems it holds ("<Trait> Emblem", by the
 * item's catalogue name), unless it has the trait already. Items that look
 * like emblems but match no trait, or that change team size, are returned in
 * `unread`.
 */
export function emblemTraits(unit: { name: string; traits: TraitRef[] }, items: ItemView[], traits: Catalog["traits"]): { gained: TraitRef[]; unread: string[] } {
  const gained: TraitRef[] = [];
  const unread: string[] = [];
  for (const item of items) {
    if (TEAM_SIZE_WORDS.test(item.description ?? "")) unread.push(`${item.name} on ${baseName(unit.name)}`);
    const m = EMBLEM.exec(item.name);
    if (!m) continue;
    const trait = traits.find((t) => t.name.toLowerCase() === m[1].trim().toLowerCase());
    if (!trait) unread.push(`${item.name} on ${baseName(unit.name)}`);
    else if (!unit.traits.some((t) => t.id === trait.id) && !gained.some((t) => t.id === trait.id)) gained.push({ id: trait.id, name: trait.name, iconUrl: trait.iconUrl });
  }
  return { gained, unread };
}

/** The page's view of every saved board whose units all resolve in the catalogue. */
export function toBoardViews(file: MetaBoardsFile, lookup: SetLookup, catalog: Catalog, rules: TipRules = {}): BoardView[] {
  const tipTraits = catalog.traits.map((t) => ({
    id: t.id,
    name: t.name,
    breakpoints: t.breakpoints,
    members: new Set(t.unitIds.map((id) => baseName(lookup.unit(id)?.name ?? id))).size,
  }));
  const tipUnit = (id: string, stars = 1, items: ItemView[] = []): TipUnit | null => {
    const set = lookup.unit(id);
    if (!set) return null;
    const view = toUnitView(set, lookup);
    const { slots, bonus } = unitEffects(view, catalog.traits);
    const { gained } = emblemTraits(view, items, catalog.traits);
    return {
      id,
      name: baseName(view.name),
      cost: view.cost,
      stars,
      traitIds: [...view.traits, ...gained].map((t) => t.id),
      ...(slots > 1 ? { slots } : {}),
      ...(Object.keys(bonus).length > 0 ? { bonus } : {}),
      ...(gained.length > 0 ? { emblemTraitIds: gained.map((t) => t.id) } : {}),
    };
  };
  const guideParts = (
    board: MetaBoardsFile["boards"][number],
    views: { entry: { unit: string; stars?: number }; view: UnitView; items: ItemView[] }[],
    carryId: string,
    unread: string[],
  ) => {
    const guide = board.guide;
    const known = <T,>(list: (T | null)[]) => list.filter((x): x is T => x !== null);
    const tipInput: TipInput = {
      board: known(views.map((v) => tipUnit(v.entry.unit, v.entry.stars ?? 1, v.items))),
      carryId,
      style: guide?.style ?? null,
      rollLevel: board.rollLevel?.level ?? null,
      early: known((guide?.early ?? []).map((e) => {
        const u = tipUnit(e.unit);
        return u ? { ...u, ...(e.holdsItems ? { holdsItems: true } : {}) } : null;
      })),
      upgrades: known(
        (guide?.lateUpgrades ?? []).map((up) => {
          const u = tipUnit(up.unit);
          if (!u) return null;
          if ("atLevel" in up) return { unit: u, atLevel: up.atLevel };
          const was = views.find((v) => v.entry.unit === up.replaces);
          const replaces = was ? tipUnit(up.replaces, was.entry.stars ?? 1) : null;
          return replaces ? { unit: u, replaces } : null;
        }),
      ),
      traits: tipTraits,
      shopOdds: lookup.shopOdds(),
      copiesForThreeStar: rules.copiesForThreeStar ?? null,
      maxInterestGold: rules.maxInterestGold ?? null,
      ...(unread.length > 0 ? { unread } : {}),
    };
    return {
      steps: playSteps(tipInput),
      facts: factLines({
        carousel: (guide?.carousel ?? []).flatMap((id) => {
          const item = lookup.item(id);
          return item ? [toItemView(item, lookup).name] : [];
        }),
        augmentKinds: guide?.augmentKinds ?? [],
        leftOut: guide?.leftOut.length ?? 0,
      }),
      difficulty: guide?.difficulty ?? null,
      tipInput,
    };
  };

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
        : placeUnits(views.map((v) => ({ ...v, ranged: v.view.ranged, cost: v.view.cost, carry: v === carry })));
      const pieces: BoardPiece[] = spots.map(({ row, col, unit: v }) => ({
        row,
        col,
        unit: v.view,
        ...(v.entry.stars ? { stars: v.entry.stars } : {}),
        items: v.items,
      }));

      // The trait list counts what the picture really gives: emblem traits, and a unit's own
      // trait bonus (traitRows counts each listed trait once per unit, so a bonus of 2 is listed twice more).
      const unread: string[] = [];
      const counted = views.map((v) => {
        const effects = unitEffects(v.view, catalog.traits);
        const emblems = emblemTraits(v.view, v.items, catalog.traits);
        unread.push(...effects.unread, ...emblems.unread);
        const extra = Object.entries(effects.bonus).flatMap(([id, n]) => {
          const ref = v.view.traits.find((t) => t.id === id) ?? catalog.traits.find((t) => t.id === id);
          return ref ? Array.from({ length: n }, () => ({ id: ref.id, name: ref.name, iconUrl: ref.iconUrl })) : [];
        });
        return { ...v.view, traits: [...v.view.traits, ...emblems.gained, ...extra] };
      });
      const traits = traitRows(counted, catalog.traits, catalog.units, TRAIT_LIMIT);
      // A trait step that changes team size would change the level the board needs.
      const counts = traitCounts(counted.map((u) => ({ id: u.id, traitIds: u.traits.map((t) => t.id) })));
      for (const t of catalog.traits) {
        const n = counts.get(t.id) ?? 0;
        if (t.steps.some((step) => step.units <= n && TEAM_SIZE_WORDS.test(step.text))) unread.push(`${t.name}'s team size step`);
      }
      const active = traits.filter((t) => t.active);
      const tankView = views.find((v) => v !== carry && v.items.length > 0 && !v.view.ranged) ?? null;
      const carryName = baseName(carry.view.name);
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
            level: spacesOf(views.map((v) => ({ id: v.entry.unit, slots: unitEffects(v.view, catalog.traits).slots }))),
            carry: { unit: carry.view, items: carry.items },
            tank: tankView ? { unit: tankView.view, items: tankView.items } : null,
            ...guideParts(board, views, carry.view.id, unread),
          },
        },
      ];
    });

  // The source's difficulty decides where there is one; the heuristic only for boards without.
  const fallback = goodFirstBoardIds(
    drafts.filter((d) => d.view.difficulty === null).map((d) => ({ id: d.board.id, carryCost: d.carryCost, activeTraitCount: d.view.activeTraitCount })),
  );
  const good = new Set(drafts.filter((d) => d.view.difficulty === "EASY" || fallback.has(d.board.id)).map((d) => d.board.id));
  const oneTraitNames = drafts.map((d) => boardName(d.traitNames, d.carryName));
  return drafts.map((d, i) => {
    // Two boards with the same short name get their second trait too.
    const clash = oneTraitNames.some((name, j) => j !== i && name === oneTraitNames[i]);
    return { ...d.view, name: boardName(d.traitNames, d.carryName, clash), goodFirst: good.has(d.board.id) };
  });
}

/**
 * The boards the "Learn two boards well" lesson shows: "Good first board"
 * ones first, then the most popular (popularity 1 is the most played), up
 * to `limit`. Pure; keeps each board as it is.
 */
export function lessonBoards<T extends { goodFirst: boolean; popularity: number }>(boards: T[], limit = 3): T[] {
  return boards
    .slice()
    .sort((a, b) => Number(b.goodFirst) - Number(a.goodFirst) || a.popularity - b.popularity)
    .slice(0, limit);
}
