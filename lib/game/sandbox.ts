import gameRules from "@/data/rules.json";
import type { ItemView, TraitView, UnitView } from "@/lib/sets/catalog";

/**
 * The practice round: a moment of a game the player can play with (its
 * units come from a recommended board: lib/sets/demo-screen, content/lessons/practice)
 * (buy, sell, reroll, buy experience, move units, give items). Pure functions
 * only, no React: every action takes a state and returns the next state with
 * a plain-language `event` saying what happened, or why it did not.
 *
 * Numbers come from data/rules.json and, for the shop odds, from the game's
 * own files (set-details.json `shopOdds`). Where the game's numbers are not
 * in any file we can check, the round uses a labelled simplification instead
 * (see PRACTICE_SIMPLIFICATIONS); it never presents those as game facts.
 * Nothing here reads a live game.
 */

export const BOARD_ROWS = 4;
export const BOARD_COLS = 7;
export const BENCH_SLOTS = 9;
/** The highest star level a unit reaches. */
export const MAX_STARS = 3;

export type Rng = () => number;

/** A small seeded random source (mulberry32), so tests and lessons are repeatable. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy of the list (Fisher-Yates), driven by a seeded source so it repeats. */
export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type SandboxRules = {
  rerollCost: number;
  xpCost: number;
  xpPerBuy: number;
  shopSize: number;
  itemsPerUnit: number;
  copiesToUpgrade: number;
  /** Chance of a unit costing 1 to 5, per player level (level 1 first), from the game files. Null: practice odds. */
  shopOdds: number[][] | null;
};

/** Everything the round needs from the set: plain catalogue values, safe to send to the browser. */
export type SandboxKit = {
  units: UnitView[];
  traits: TraitView[];
  recipes: ItemView[];
  components: ItemView[];
  rules: SandboxRules;
};

export type Piece = { uid: number; unit: UnitView; stars: number; items: ItemView[] };
export type BoardPiece = Piece & { row: number; col: number };
export type Place = { at: "bench"; slot: number } | { at: "board"; row: number; col: number };

export type SandboxEvent = { ok: boolean; text: string };

export type SandboxCounts = {
  bought: number;
  sold: number;
  rerolls: number;
  xpBought: number;
  levelUps: number;
  upgrades: number;
  itemsGiven: number;
  itemsMade: number;
  moves: number;
};

export type SandboxState = {
  gold: number;
  level: number;
  xp: number;
  shop: (UnitView | null)[];
  bench: (Piece | null)[];
  board: BoardPiece[];
  /** The item storage. */
  items: ItemView[];
  /**
   * Fixed shops for the first rerolls, in order (from `SandboxSetup.rerollShops`): the reroll numbered
   * `counts.rerolls` (0 first) shows entry `counts.rerolls`, its empty or missing slots rolled. Empty: every reroll rolls.
   */
  rerollShops: (UnitView | null)[][];
  event: SandboxEvent | null;
  counts: SandboxCounts;
  nextUid: number;
};

/**
 * What the round simplifies, in plain words, for the note under the picture.
 * The shop odds line depends on whether the game's odds were found.
 */
export function practiceSimplifications(rules: SandboxRules): string[] {
  return [
    rules.shopOdds
      ? "Shop: which costs show up at each level follows the game's own odds, but every unit of a cost is equally likely (the shared pool of copies is not counted)."
      : "Shop: cheaper units show up more often. These odds are made up for practice.",
    "No fights, rounds or income, and the clock stands still: gold only changes when you spend it or sell.",
  ];
}

// ---------------------------------------------------------------------------
// Numbers

/**
 * Experience needed to go from `level` to the next: data/rules.json
 * `xpToLevel2` to `xpToLevel10` (owner, 2026-11-12). 0 at or above the top level.
 */
export function xpToNextLevel(level: number): number {
  const need = (gameRules as Record<string, unknown>)[`xpToLevel${level + 1}`];
  return typeof need === "number" ? need : 0;
}

/**
 * The highest level: data/rules.json `maxLevel` (10), and never above it,
 * however many odds rows a file holds (the game files carry an unused 11th
 * row; the saved odds are trimmed to maxLevel). Fewer saved rows lower it, so
 * a level always has odds. Without saved odds, the practice odds stop at 9.
 */
export function maxLevel(rules: SandboxRules): number {
  return Math.min(rules.shopOdds?.length ?? 9, gameRules.maxLevel);
}

/**
 * What a unit sells for (data/rules.json): a 1-star unit sells for its cost;
 * an upgraded unit sells for what its copies cost minus `upgradedSellLoss`,
 * except units costing `fullSellBackCost`, which sell for the full amount
 * (a 2-star 3-cost cost 9 gold and sells for 8; a 2-star 1-cost sells for 3).
 */
export function sellValue(piece: Piece, rules: SandboxRules): number {
  return sellBackFor(piece.unit.cost, piece.stars, { copiesToUpgrade: rules.copiesToUpgrade, upgradedSellLoss: gameRules.upgradedSellLoss, fullSellBackCost: gameRules.fullSellBackCost });
}

/** The same sell rule from plain numbers (the quizzes use it with the rules in their kit). */
export function sellBackFor(cost: number, stars: number, rules: { copiesToUpgrade: number; upgradedSellLoss: number; fullSellBackCost: number }): number {
  const paid = cost * rules.copiesToUpgrade ** (stars - 1);
  const loses = stars > 1 && cost > rules.fullSellBackCost;
  return loses ? paid - rules.upgradedSellLoss : paid;
}

/** Odds as whole percentages for the shop's odds strip: [0.55, 0.3, 0.15, 0, 0] -> [55, 30, 15, 0, 0]. */
export function oddsPercents(odds: number[]): number[] {
  return odds.map((share) => Math.round(share * 100));
}

/** Chance of each cost (index 0 = cost 1) at a level. */
export function shopOddsFor(level: number, rules: Pick<SandboxRules, "shopOdds">): number[] {
  if (rules.shopOdds && rules.shopOdds.length > 0) {
    return rules.shopOdds[Math.min(Math.max(level, 1), rules.shopOdds.length, gameRules.maxLevel) - 1];
  }
  // Practice odds (no saved odds): cheaper units more often; one more cost tier opens every two levels.
  const open = Math.min(5, 1 + Math.floor(level / 2));
  const weights = [5, 4, 3, 2, 1].map((w, i) => (i < open ? w : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
}

/** One shop: each slot rolls a cost by the level's odds, then a unit of that cost. */
export function rollShop(kit: SandboxKit, level: number, rng: Rng): (UnitView | null)[] {
  const odds = shopOddsFor(level, kit.rules);
  const byCost = new Map<number, UnitView[]>();
  for (const unit of kit.units) byCost.set(unit.cost, [...(byCost.get(unit.cost) ?? []), unit]);
  const costs = [...byCost.keys()].sort((a, b) => a - b);
  return Array.from({ length: kit.rules.shopSize }, () => {
    if (costs.length === 0) return null;
    let roll = rng();
    let cost = costs[0];
    for (let i = 0; i < odds.length; i++) {
      roll -= odds[i];
      if (roll < 0) {
        cost = i + 1;
        break;
      }
    }
    // A cost the set has no units for falls back to the nearest cheaper one.
    const have = [...costs].reverse().find((c) => c <= cost) ?? costs[0];
    const pool = byCost.get(have) ?? [];
    return pool[Math.floor(rng() * pool.length)] ?? null;
  });
}

// ---------------------------------------------------------------------------
// Building a state

export type SandboxSetup = {
  gold: number;
  level: number;
  xp?: number;
  /** Fixed shop; slots left out are rolled. */
  shop?: (UnitView | null)[];
  bench?: { unit: UnitView; stars?: number; items?: ItemView[] }[];
  board?: { unit: UnitView; row: number; col: number; stars?: number; items?: ItemView[] }[];
  items?: ItemView[];
  /**
   * Fixed shops for the first rerolls, so a lesson can promise a copy is findable in every set: the first
   * reroll shows the first list, and so on. Slots left out or null are rolled as usual; rerolls past the list roll.
   */
  rerollShops?: (UnitView | null)[][];
};

const NO_COUNTS: SandboxCounts = {
  bought: 0,
  sold: 0,
  rerolls: 0,
  xpBought: 0,
  levelUps: 0,
  upgrades: 0,
  itemsGiven: 0,
  itemsMade: 0,
  moves: 0,
};

/** A shop of `shopSize` slots: the fixed units where given, the rolled ones elsewhere. */
function fillShop(kit: SandboxKit, fixed: readonly (UnitView | null)[] | undefined, rolled: (UnitView | null)[], keepNull: boolean): (UnitView | null)[] {
  return Array.from({ length: kit.rules.shopSize }, (_, i) => {
    if (!fixed || i >= fixed.length) return rolled[i];
    return fixed[i] ?? (keepNull ? null : rolled[i]);
  });
}

export function createSandbox(kit: SandboxKit, setup: SandboxSetup, rng: Rng): SandboxState {
  let uid = 1;
  // A fixed first shop keeps a null slot empty (a bought-out slot); a fixed reroll's null slot is rolled.
  const shop = fillShop(kit, setup.shop, rollShop(kit, setup.level, rng), true);
  const bench: (Piece | null)[] = Array.from({ length: BENCH_SLOTS }, () => null);
  (setup.bench ?? []).slice(0, BENCH_SLOTS).forEach((b, i) => {
    bench[i] = { uid: uid++, unit: b.unit, stars: b.stars ?? 1, items: b.items ?? [] };
  });
  const board: BoardPiece[] = (setup.board ?? []).map((b) => ({
    uid: uid++,
    unit: b.unit,
    stars: b.stars ?? 1,
    items: b.items ?? [],
    row: b.row,
    col: b.col,
  }));
  return {
    gold: setup.gold,
    level: setup.level,
    xp: setup.xp ?? 0,
    shop,
    bench,
    board,
    items: setup.items ?? [],
    rerollShops: setup.rerollShops ?? [],
    event: null,
    counts: { ...NO_COUNTS },
    nextUid: uid,
  };
}

// ---------------------------------------------------------------------------
// Reading a state

export function pieceAt(state: SandboxState, place: Place): Piece | undefined {
  if (place.at === "bench") return state.bench[place.slot] ?? undefined;
  return state.board.find((p) => p.row === place.row && p.col === place.col);
}

/** Every unit you own: board first, then bench. */
export function allPieces(state: SandboxState): Piece[] {
  return [...state.board, ...state.bench.filter((p): p is Piece => p !== null)];
}

/** Units on the board, one per name: a trait counts each different unit once. */
export function fieldedUnits(state: SandboxState): UnitView[] {
  const seen = new Set<string>();
  return state.board
    .map((p) => p.unit)
    .filter((unit) => (seen.has(unit.id) ? false : (seen.add(unit.id), true)));
}

/** How many units of each trait are on the board (each different unit once). */
export function traitCounts(state: SandboxState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const unit of fieldedUnits(state)) {
    for (const trait of unit.traits) counts.set(trait.id, (counts.get(trait.id) ?? 0) + 1);
  }
  return counts;
}

/** Traits switched on: the count reached the trait's first step. */
export function activeTraitIds(state: SandboxState, kit: SandboxKit): string[] {
  const counts = traitCounts(state);
  return kit.traits
    .filter((t) => t.breakpoints.length > 0 && (counts.get(t.id) ?? 0) >= t.breakpoints[0])
    .map((t) => t.id);
}

function placeName(place: Place): string {
  return place.at === "bench" ? `bench slot ${place.slot + 1}` : `board row ${place.row + 1}, space ${place.col + 1}`;
}

function onBoard(row: number, col: number): boolean {
  return Number.isInteger(row) && Number.isInteger(col) && row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS;
}

// ---------------------------------------------------------------------------
// Actions

function refuse(state: SandboxState, text: string): SandboxState {
  return { ...state, event: { ok: false, text } };
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => WORDS[n] ?? String(n);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Joins copies: whenever `copiesToUpgrade` copies of one unit at one star
 * level are owned (bench and board together), they become one unit a star
 * higher. It stands where the first board copy stood (else the first bench
 * copy), keeps up to `itemsPerUnit` items and sends the rest to storage.
 * Repeats, so a join can lead to the next one.
 */
function joinCopies(state: SandboxState, kit: SandboxKit): { state: SandboxState; lines: string[] } {
  const need = kit.rules.copiesToUpgrade;
  let next = state;
  const lines: string[] = [];
  for (;;) {
    const pieces = allPieces(next);
    const group = pieces.find(
      (p) => p.stars < MAX_STARS && pieces.filter((q) => q.unit.id === p.unit.id && q.stars === p.stars).length >= need,
    );
    if (!group) break;
    const copies = pieces.filter((q) => q.unit.id === group.unit.id && q.stars === group.stars).slice(0, need);
    const uids = new Set(copies.map((c) => c.uid));
    const keep = copies.flatMap((c) => c.items);
    const joined: Piece = {
      uid: next.nextUid,
      unit: group.unit,
      stars: group.stars + 1,
      items: keep.slice(0, kit.rules.itemsPerUnit),
    };
    const spot = next.board.find((p) => uids.has(p.uid));
    const benchSlot = next.bench.findIndex((p) => p !== null && uids.has(p.uid));
    const bench = next.bench.map((p) => (p && uids.has(p.uid) ? null : p));
    let board = next.board.filter((p) => !uids.has(p.uid));
    if (spot) board = [...board, { ...joined, row: spot.row, col: spot.col }];
    else bench[benchSlot] = joined;
    next = {
      ...next,
      bench,
      board,
      items: [...next.items, ...keep.slice(kit.rules.itemsPerUnit)],
      nextUid: next.nextUid + 1,
      counts: { ...next.counts, upgrades: next.counts.upgrades + 1 },
    };
    lines.push(`${capital(word(need))} copies of ${group.unit.name} joined into a ${joined.stars}-star ${group.unit.name}.`);
    if (keep.length > kit.rules.itemsPerUnit) lines.push("Items it could not hold went back to your item storage.");
  }
  return { state: next, lines };
}

/**
 * Buying this unit now would complete a star-up: you already own one fewer
 * than `copiesToUpgrade` copies of it at 1 star (bench and board together).
 * The shop shows the game's "upgrade available" glow on such a card.
 */
export function completesUpgrade(state: SandboxState, kit: SandboxKit, unitId: string): boolean {
  const owned = allPieces(state).filter((p) => p.unit.id === unitId && p.stars === 1).length;
  return owned >= kit.rules.copiesToUpgrade - 1;
}

export function buy(state: SandboxState, kit: SandboxKit, shopSlot: number): SandboxState {
  const unit = state.shop[shopSlot];
  if (!unit) return refuse(state, "That shop slot is empty. Reroll for new units.");
  if (state.gold < unit.cost) {
    return refuse(state, `${unit.name} costs ${unit.cost} gold and you have ${state.gold}. Sell a unit to get gold back.`);
  }
  const slot = state.bench.findIndex((p) => p === null);
  if (slot < 0) return refuse(state, "Your bench is full. Sell a unit or move one onto the board first.");
  const bench = [...state.bench];
  bench[slot] = { uid: state.nextUid, unit, stars: 1, items: [] };
  const shop = state.shop.map((u, i) => (i === shopSlot ? null : u));
  const bought: SandboxState = {
    ...state,
    gold: state.gold - unit.cost,
    shop,
    bench,
    nextUid: state.nextUid + 1,
    counts: { ...state.counts, bought: state.counts.bought + 1 },
  };
  const { state: next, lines } = joinCopies(bought, kit);
  return { ...next, event: { ok: true, text: [`Bought ${unit.name} for ${unit.cost} gold.`, ...lines].join(" ") } };
}

export function sell(state: SandboxState, kit: SandboxKit, place: Place): SandboxState {
  const piece = pieceAt(state, place);
  if (!piece) return refuse(state, `There is no unit on ${placeName(place)} to sell.`);
  const value = sellValue(piece, kit.rules);
  const next: SandboxState = {
    ...state,
    gold: state.gold + value,
    bench: state.bench.map((p) => (p && p.uid === piece.uid ? null : p)),
    board: state.board.filter((p) => p.uid !== piece.uid),
    items: [...state.items, ...piece.items],
    counts: { ...state.counts, sold: state.counts.sold + 1 },
  };
  const itemsLine = piece.items.length > 0 ? " Its items went back to your item storage." : "";
  return { ...next, event: { ok: true, text: `Sold ${piece.unit.name} for ${value} gold.${itemsLine}` } };
}

export function reroll(state: SandboxState, kit: SandboxKit, rng: Rng): SandboxState {
  const cost = kit.rules.rerollCost;
  if (state.gold < cost) return refuse(state, `A reroll costs ${cost} gold and you have ${state.gold}.`);
  const rolled = rollShop(kit, state.level, rng);
  const fixed = state.rerollShops[state.counts.rerolls];
  return {
    ...state,
    gold: state.gold - cost,
    shop: fixed ? fillShop(kit, fixed, rolled, false) : rolled,
    counts: { ...state.counts, rerolls: state.counts.rerolls + 1 },
    event: { ok: true, text: `Rerolled the shop for ${cost} gold: ${kit.rules.shopSize} new units to pick from.` },
  };
}

export function buyXp(state: SandboxState, kit: SandboxKit): SandboxState {
  const { xpCost, xpPerBuy } = kit.rules;
  const top = maxLevel(kit.rules);
  if (state.level >= top) return refuse(state, `You are at level ${top}, the highest level.`);
  if (state.gold < xpCost) return refuse(state, `Experience costs ${xpCost} gold and you have ${state.gold}.`);
  let level = state.level;
  let xp = state.xp + xpPerBuy;
  while (level < top && xp >= xpToNextLevel(level)) {
    xp -= xpToNextLevel(level);
    level++;
  }
  if (level >= top) xp = 0;
  const up = level - state.level;
  const text =
    up > 0
      ? `Bought ${xpPerBuy} experience for ${xpCost} gold. Level up. You are level ${level}, so ${level} units can fight.`
      : `Bought ${xpPerBuy} experience for ${xpCost} gold: ${xp} of ${xpToNextLevel(level)} toward level ${level + 1}.`;
  return {
    ...state,
    gold: state.gold - xpCost,
    level,
    xp,
    counts: { ...state.counts, xpBought: state.counts.xpBought + 1, levelUps: state.counts.levelUps + up },
    event: { ok: true, text },
  };
}

/**
 * Moves a unit between bench slots and board spaces. A taken target swaps
 * the two. A unit joining the board from the bench needs room under the
 * level limit (the board holds at most `level` units).
 */
export function samePlace(a: Place, b: Place): boolean {
  if (a.at === "bench" && b.at === "bench") return a.slot === b.slot;
  return a.at === "board" && b.at === "board" && a.row === b.row && a.col === b.col;
}

export function move(state: SandboxState, from: Place, to: Place): SandboxState {
  const piece = pieceAt(state, from);
  if (!piece) return refuse(state, `There is no unit on ${placeName(from)} to move.`);
  if (to.at === "board" && !onBoard(to.row, to.col)) return refuse(state, "That space is not on your half of the board.");
  if (to.at === "bench" && (to.slot < 0 || to.slot >= BENCH_SLOTS)) return refuse(state, "That bench slot does not exist.");
  if (samePlace(from, to)) {
    return { ...state, event: { ok: true, text: `Put ${piece.unit.name} back where it was.` } };
  }
  const other = pieceAt(state, to);
  const joiningBoard = from.at === "bench" && to.at === "board" && !other;
  if (joiningBoard && state.board.length >= state.level) {
    return refuse(
      state,
      `Your level is ${state.level}, so only ${state.level} units can fight. Buy experience to field more.`,
    );
  }

  const bench = [...state.bench];
  let board = state.board.filter((p) => p.uid !== piece.uid && p.uid !== other?.uid);
  const strip = ({ uid, unit, stars, items }: Piece): Piece => ({ uid, unit, stars, items });
  const put = (p: Piece, place: Place) => {
    if (place.at === "bench") bench[place.slot] = strip(p);
    else board = [...board, { ...strip(p), row: place.row, col: place.col }];
  };
  if (from.at === "bench") bench[from.slot] = null;
  if (to.at === "bench") bench[to.slot] = null;
  put(piece, to);
  if (other) put(other, from);

  const text = other
    ? `Swapped ${piece.unit.name} and ${other.unit.name}.`
    : to.at === "board" && from.at === "bench"
      ? `Moved ${piece.unit.name} onto the board. It will fight.`
      : to.at === "bench" && from.at === "board"
        ? `Moved ${piece.unit.name} to the bench. It will wait and not fight.`
        : `Moved ${piece.unit.name} to ${placeName(to)}.`;
  return { ...state, bench, board, counts: { ...state.counts, moves: state.counts.moves + 1 }, event: { ok: true, text } };
}

/** The finished item two parts make, or undefined. */
export function combine(kit: SandboxKit, a: ItemView, b: ItemView): ItemView | undefined {
  return kit.recipes.find(
    (r) => r.recipe && ((r.recipe[0].id === a.id && r.recipe[1].id === b.id) || (r.recipe[0].id === b.id && r.recipe[1].id === a.id)),
  );
}

/**
 * Gives an item from storage to a unit. A part given to a unit already
 * holding a part joins it into the finished item, as in the game.
 */
export function giveItem(state: SandboxState, kit: SandboxKit, storageIndex: number, place: Place): SandboxState {
  const item = state.items[storageIndex];
  if (!item) return refuse(state, "There is no item in that storage slot.");
  const piece = pieceAt(state, place);
  if (!piece) return refuse(state, `Items go on a unit. There is no unit on ${placeName(place)}.`);

  let items = piece.items;
  let text: string;
  let made = false;
  const partIndex = item.isComponent ? items.findIndex((held) => held.isComponent && combine(kit, held, item)) : -1;
  if (partIndex >= 0) {
    const result = combine(kit, items[partIndex], item) as ItemView;
    text = `${items[partIndex].name} and ${item.name} became ${result.name} on ${piece.unit.name}.`;
    items = items.map((held, i) => (i === partIndex ? result : held));
    made = true;
  } else if (items.length >= kit.rules.itemsPerUnit) {
    return refuse(state, `${piece.unit.name} already holds ${kit.rules.itemsPerUnit} items, the most a unit can hold.`);
  } else {
    items = [...items, item];
    text = item.isComponent
      ? `Gave ${item.name} to ${piece.unit.name}. Give it a second component to make a finished item.`
      : `Gave ${item.name} to ${piece.unit.name}.`;
  }

  const update = <P extends Piece>(p: P): P => (p.uid === piece.uid ? { ...p, items } : p);
  return {
    ...state,
    bench: state.bench.map((p) => (p ? update(p) : p)),
    board: state.board.map(update),
    items: state.items.filter((_, i) => i !== storageIndex),
    counts: {
      ...state.counts,
      itemsGiven: state.counts.itemsGiven + 1,
      itemsMade: state.counts.itemsMade + (made ? 1 : 0),
    },
    event: { ok: true, text },
  };
}
