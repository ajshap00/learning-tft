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
  /** "How to play it": Plan, Early, Middle, Late. */
  steps: PlayStep[];
};

/** The board's name: its top trait (or top two, to tell boards apart) and its carry. */
export function boardName(traitNames: string[], carryName: string, useTwo = false): string {
  const [first, second] = traitNames;
  if (!first) return `Built around ${carryName}`;
  return useTwo && second ? `${first} and ${second} with ${carryName}` : `${first} with ${carryName}`;
}

const listWords = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/** One step of "How to play it", in the order a game goes. */
export type PlayStep = { label: "Plan" | "Early" | "Middle" | "Late"; text: string };

/** What the steps need to know about a unit on the board. */
export type StepUnit = { id: string; name: string; cost: number; stars?: number; ranged?: boolean; traitIds: string[] };
/** What the steps need to know about a trait. */
export type StepTrait = { id: string; name: string; breakpoints: number[] };

/** Units per trait, counting each different unit once. */
function traitCounts(units: StepUnit[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const unit of new Map(units.map((u) => [u.id, u])).values()) {
    for (const id of unit.traitIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** Highest breakpoint the count reaches, or 0. */
const reachedAt = (breakpoints: number[], count: number) => breakpoints.filter((n) => n <= count).pop() ?? 0;

/**
 * The trait step that adding `added` to `before` newly reaches: the trait
 * among the added units' traits whose reached breakpoint goes up, picking the
 * highest breakpoint (then the name). Null when nothing new switches on.
 */
function newStep(before: StepUnit[], added: StepUnit[], traits: StepTrait[]): { name: string; at: number } | null {
  const was = traitCounts(before);
  const now = traitCounts([...before, ...added]);
  const touched = new Set(added.flatMap((u) => u.traitIds));
  const gains = traits
    .filter((t) => touched.has(t.id))
    .map((t) => ({ name: t.name, was: reachedAt(t.breakpoints, was.get(t.id) ?? 0), at: reachedAt(t.breakpoints, now.get(t.id) ?? 0) }))
    .filter((g) => g.at > g.was);
  gains.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
  return gains[0] ? { name: gains[0].name, at: gains[0].at } : null;
}

/**
 * "How to play it": four short steps (Plan, Early, Middle, Late) worked out
 * from the board's units and the trait breakpoints alone, so they stay right
 * after a refresh and never copy a site's words. The carry's cost picks the
 * plan; the units split into cheapest first, middle, and the dearest that
 * finish the board, each naming the trait step it reaches. A dear carry gets
 * a cheaper stand-in that shares a trait with it (one that fights from
 * the same distance if there is one). Never says which item goes
 * where: the picture shows that. Pure.
 */
export function playSteps({ units, carryId, traits }: { units: StepUnit[]; carryId: string; traits: StepTrait[] }): PlayStep[] {
  const carry = units.find((u) => u.id === carryId);
  if (!carry || units.length === 0) return [];
  const names = (list: StepUnit[]) => listWords(list.map((u) => u.name));

  // Plan, by the carry's cost and stars.
  let plan: string;
  if (carry.cost <= 2) {
    const cheapCore = units.filter((u) => u.id !== carry.id && u.cost <= 2);
    const starred = cheapCore.filter((u) => (u.stars ?? 0) >= 3);
    const core = [carry, ...(starred.length > 0 ? starred : cheapCore).slice(0, 2)];
    plan = `Stay at a low level and save gold. Then reroll for 3-star ${names(core)}.`;
  } else if (carry.cost === 3) {
    const goal = (carry.stars ?? 0) >= 3 ? "a 3-star" : "a 2-star";
    plan = `Level at the normal pace. In the middle of the game, reroll for ${goal} ${carry.name}.`;
  } else {
    plan = `Keep your gold and level up quickly. Look for ${carry.name} once you reach level ${units.length}, where the whole board fits.`;
  }

  // Split: the cheapest three first, the dearest two (three on a big board) last, the rest between.
  // Ties by cost put the carry later, so it is in the step where you look for it.
  const ordered = units
    .slice()
    .sort((a, b) => a.cost - b.cost || Number(a.id === carry.id) - Number(b.id === carry.id) || a.name.localeCompare(b.name));
  const earlyCount = Math.min(3, Math.max(1, ordered.length - 2));
  const early = ordered.slice(0, earlyCount);
  const rest = ordered.slice(earlyCount);
  const late = rest.slice(-Math.min(rest.length, ordered.length >= 9 ? 3 : 2));
  // A dear carry always comes last: it is the unit you are levelling to find.
  if (carry.cost >= 4 && rest.includes(carry) && !late.includes(carry)) late.unshift(carry);
  const middle = rest.filter((u) => !late.includes(u));

  // Early: the lowest first breakpoint the cheap units switch on together.
  const earlyCounts = traitCounts(early);
  const earlyTrait = traits
    .filter((t) => t.breakpoints.length > 0 && (earlyCounts.get(t.id) ?? 0) >= t.breakpoints[0])
    .sort((a, b) => a.breakpoints[0] - b.breakpoints[0] || (earlyCounts.get(b.id) ?? 0) - (earlyCounts.get(a.id) ?? 0) || a.name.localeCompare(b.name))[0];
  const earlyText = earlyTrait
    ? `Buy ${names(early)} first. Together they switch on ${earlyTrait.name}.`
    : `Buy ${names(early)} and keep them on your bench. Until they fit, play your strongest upgraded units.`;

  // Middle: what to add as you level, and the trait step it reaches.
  let middleText: string;
  if (middle.length > 0) {
    const step = newStep(early, middle, traits);
    middleText = `As you level, add ${names(middle)}.${step ? ` That takes ${step.name} to ${step.at}.` : ""}`;
  } else {
    middleText = `As you level, keep buying copies to get your units to two stars.`;
  }
  if (carry.cost >= 4) {
    const shares = (u: StepUnit) => u.traitIds.filter((id) => carry.traitIds.includes(id)).length;
    const standIn = units
      .filter((u) => u.id !== carry.id && u.cost < carry.cost && shares(u) > 0)
      .sort(
        (a, b) =>
          Number(b.ranged === carry.ranged) - Number(a.ranged === carry.ranged) ||
          b.cost - a.cost ||
          shares(b) - shares(a) ||
          a.name.localeCompare(b.name),
      )[0];
    if (standIn) middleText += ` Until you find ${carry.name}, ${standIn.name} can stand in its place.`;
  }

  // Late: the dearest units, the level the full board needs, and what it reaches.
  const lateStep = newStep([...early, ...middle], late, traits);
  const lateText =
    late.length > 0
      ? `Finish with ${names(late)}. The full board needs level ${units.length}${lateStep ? `, and ${lateStep.name} reaches ${lateStep.at}` : ""}.`
      : `The full board needs level ${units.length}.`;

  return [
    { label: "Plan", text: plan },
    { label: "Early", text: earlyText },
    { label: "Middle", text: middleText },
    { label: "Late", text: lateText },
  ];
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
        : placeUnits(views.map((v) => ({ ...v, ranged: v.view.ranged, cost: v.view.cost, carry: v === carry })));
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
            steps: playSteps({
              units: views.map((v) => ({
                id: v.view.id,
                name: baseName(v.view.name),
                cost: v.view.cost,
                ranged: v.view.ranged,
                ...(v.entry.stars ? { stars: v.entry.stars } : {}),
                traitIds: v.view.traits.map((t) => t.id),
              })),
              carryId: carry.view.id,
              traits: catalog.traits,
            }),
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
