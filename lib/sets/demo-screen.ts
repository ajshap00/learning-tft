import rules from "@/data/rules.json";
import type { SandboxKit } from "@/lib/game/sandbox";
import { getCatalog, RANGED_FROM, toUnitView, type ItemView, type TraitView, type UnitView } from "./catalog";
import type { SetLookup, SetUnit } from "./lookup";

/** A unit in a trait's member list (the same fields as the trait card's). */
type TraitMember = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl">;

/**
 * A made-up moment of a game, built from the current set's real units, traits
 * and items, for the lesson pictures: a board with tough units in front and
 * ranged units behind, the traits that team switches on, a shop, a bench and
 * the player list. Everything is picked by cost, range and shared traits from
 * the saved set files, never by name, so a new set needs no code change.
 * It is an illustration: it never comes from a live game.
 */
export type DemoBoardUnit = { unit: UnitView; row: number; col: number; stars: number; items: ItemView[] };

export type DemoTrait = TraitView & {
  count: number;
  /** Units needed for the next step, or null at the last step. */
  nextAt: number | null;
  /** Switched on: the count reached the first breakpoint. */
  active: boolean;
  /** Every unit in the set with this trait (one per name). */
  members: TraitMember[];
  /** IDs of the members in the picture. */
  onBoard: string[];
};

export type DemoScreen = {
  stage: string;
  level: number;
  gold: number;
  winStreak: number;
  board: DemoBoardUnit[];
  bench: UnitView[];
  shop: UnitView[];
  traits: DemoTrait[];
  /** What waits in the item storage, under the traits. */
  itemBench: ItemView[];
  players: { name: string; health: number; you: boolean }[];
  costs: { xp: number; reroll: number };
};

/** The pretend numbers on the picture. Nothing reads them but the drawing. */
const SCENE = {
  stage: "3-5",
  level: 6,
  gold: 32,
  winStreak: 2,
  /** Health of the eight players, highest first; `youAt` is the player's place in that list. */
  health: [94, 88, 81, 72, 66, 51, 38, 17],
  youAt: 2,
  /** Front row (nearest the enemy) and back row columns, filled in this order. */
  frontCols: [3, 2, 4, 1, 5],
  backCols: [0, 6, 3, 1, 5],
  frontRow: 0,
  backRow: 3,
  maxCost: 4,
  shopCosts: [1, 1, 2, 2, 3],
} as const;

/**
 * Picks the team: the trait whose members give the most balanced line-up
 * (melee units for the front, ranged for the back), topped up with units
 * that share a trait with it.
 */
function pickTeam(lookup: SetLookup, size: number): SetUnit[] {
  // One form per unit, so the same unit never stands twice under different forms.
  const shown = new Set(getCatalog(lookup).units.map((u) => u.id));
  const pool = lookup.setUnits().filter((u) => shown.has(u.id) && u.cost <= SCENE.maxCost && u.imageUrl);
  const isRanged = (u: SetUnit) => (u.range ?? 1) >= RANGED_FROM;
  let best: SetUnit[] = [];
  let bestScore = -1;
  for (const trait of lookup.setTraits()) {
    if (Math.max(...trait.breakpoints) < 2) continue;
    const members = pool.filter((u) => u.traits.includes(trait.id)).slice(0, size);
    const score = Math.min(members.filter(isRanged).length, members.filter((u) => !isRanged(u)).length) * 10 + members.length;
    if (score > bestScore) {
      best = members;
      bestScore = score;
    }
  }
  const team = [...best];
  const sharesTrait = (u: SetUnit) => team.some((t) => t.traits.some((id) => u.traits.includes(id)));
  for (const wantRanged of [false, true]) {
    for (const unit of pool) {
      if (team.length >= size) break;
      const have = team.filter((t) => isRanged(t) === wantRanged).length;
      if (have >= Math.ceil(size / 2) || team.includes(unit) || isRanged(unit) !== wantRanged) continue;
      if (sharesTrait(unit)) team.push(unit);
    }
  }
  for (const unit of pool) {
    if (team.length >= size) break;
    if (!team.includes(unit)) team.push(unit);
  }
  return team;
}

/**
 * The trait list for a board: each trait the fielded units carry, counting
 * each different unit once, with how many more the next step needs. Switched
 * on traits first, then by count. Shared by the still picture and the
 * practice round, where it updates as units move.
 */
export function traitRows(fielded: UnitView[], traits: TraitView[], units: UnitView[], limit = 7): DemoTrait[] {
  const onBoard = new Set(fielded.map((u) => u.id));
  const counts = new Map<string, number>();
  for (const id of onBoard) {
    const unit = fielded.find((u) => u.id === id);
    for (const trait of unit?.traits ?? []) counts.set(trait.id, (counts.get(trait.id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => {
      const trait = traits.find((t) => t.id === id);
      if (!trait) return null;
      const members = units
        .filter((u) => trait.unitIds.includes(u.id))
        .map(({ id: unitId, name, cost, portraitUrl, splashUrl }) => ({ id: unitId, name, cost, portraitUrl, splashUrl }));
      return {
        ...trait,
        count,
        nextAt: trait.breakpoints.find((n) => n > count) ?? null,
        active: trait.breakpoints.length > 0 && count >= trait.breakpoints[0],
        members,
        onBoard: members.filter((m) => onBoard.has(m.id)).map((m) => m.id),
      };
    })
    .filter((t): t is DemoTrait => t !== null)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * What the practice round needs from the set (plain values for the browser):
 * the units the shop can offer (pictured, cost 1 to 5), traits, recipes and
 * parts, the rules from data/rules.json and the shop odds from the game files.
 */
export function toSandboxKit(lookup: SetLookup): SandboxKit {
  const catalog = getCatalog(lookup);
  return {
    units: catalog.units.filter((u) => (u.portraitUrl || u.splashUrl) && u.cost >= rules.minUnitCost && u.cost <= rules.maxUnitCost),
    traits: catalog.traits,
    recipes: catalog.recipes.filter((item) => item.imageUrl),
    components: catalog.components.filter((item) => item.imageUrl),
    rules: {
      rerollCost: rules.rerollCost,
      xpCost: rules.xpCost,
      xpPerBuy: rules.xpPerBuy,
      shopSize: rules.shopSize,
      itemsPerUnit: rules.itemsPerUnit,
      copiesToUpgrade: rules.copiesToUpgrade,
      shopOdds: lookup.shopOdds(),
    },
  };
}

/** Null when the set has no details file (no traits or ranges to build a believable board from). */
export function toDemoScreen(lookup: SetLookup): DemoScreen | null {
  const team = pickTeam(lookup, SCENE.level);
  if (team.length < 2) return null;

  const catalog = getCatalog(lookup);
  const front = team.filter((u) => (u.range ?? 1) < RANGED_FROM).sort((a, b) => b.cost - a.cost);
  const back = team.filter((u) => (u.range ?? 1) >= RANGED_FROM).sort((a, b) => b.cost - a.cost);
  const finished = catalog.recipes.filter((item) => item.imageUrl);
  const carryItems = finished.slice(0, rules.itemsPerUnit);
  const tankItems = finished.slice(rules.itemsPerUnit, rules.itemsPerUnit + 1);

  const board: DemoBoardUnit[] = [
    ...front.slice(0, SCENE.frontCols.length).map((unit, i) => ({
      unit: toUnitView(unit, lookup),
      row: SCENE.frontRow,
      col: SCENE.frontCols[i],
      stars: i === 0 ? 2 : 1,
      items: i === 0 ? tankItems : [],
    })),
    ...back.slice(0, SCENE.backCols.length).map((unit, i) => ({
      unit: toUnitView(unit, lookup),
      row: SCENE.backRow,
      col: SCENE.backCols[i],
      stars: i === 0 ? 2 : 1,
      items: i === 0 ? carryItems : [],
    })),
  ];

  const onBoard = new Set(board.map((b) => b.unit.id));
  const shown = (id: string) => catalog.units.some((u) => u.id === id);
  const traits = traitRows(
    board.map((b) => b.unit),
    catalog.traits,
    catalog.units,
  );

  const spare = lookup.setUnits().filter((u) => shown(u.id) && u.imageUrl && !onBoard.has(u.id));
  const shop: UnitView[] = [];
  for (const cost of SCENE.shopCosts) {
    const pick = spare.find((u) => u.cost === cost && !shop.some((s) => s.id === u.id));
    if (pick) shop.push(toUnitView(pick, lookup));
  }
  // The bench holds a second copy of a unit on the board (on its way to an upgrade) and one spare.
  const bench = [board[1]?.unit, shop.length > 0 ? toUnitView(spare[spare.length - 1], lookup) : undefined].filter(
    (u): u is UnitView => Boolean(u),
  );

  // Item storage: two parts and one finished item not already on a unit.
  const held = new Set(board.flatMap((b) => b.items.map((i) => i.id)));
  const itemBench = [
    ...catalog.components.filter((item) => item.imageUrl).slice(0, 2),
    ...finished.filter((item) => !held.has(item.id)).slice(0, 1),
  ];

  return {
    stage: SCENE.stage,
    level: SCENE.level,
    gold: SCENE.gold,
    winStreak: SCENE.winStreak,
    board,
    bench,
    shop,
    traits,
    itemBench,
    players: SCENE.health.map((health, i) => ({
      name: i === SCENE.youAt ? "You" : `Player ${i < SCENE.youAt ? i + 1 : i}`,
      health,
      you: i === SCENE.youAt,
    })),
    costs: { xp: rules.xpCost, reroll: rules.rerollCost },
  };
}
