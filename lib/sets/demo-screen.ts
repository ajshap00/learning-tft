import rules from "@/data/rules.json";
import { shopOddsFor, xpToNextLevel, type SandboxKit } from "@/lib/game/sandbox";
import { stageRounds, withResults, type StageRound } from "@/lib/game/stage-rounds";
import { tacticianPictures } from "@/lib/player/companion";
import { companionsFile } from "@/lib/player/companions-file";
import { getCatalog, RANGED_FROM, toUnitView, type ItemView, type UnitView } from "./catalog";
import type { SetLookup, SetUnit } from "./lookup";
import { traitRows, type DemoTrait } from "./trait-rows";

export { traitRows, type DemoTrait };

/**
 * A made-up moment of a game, built from the current set's real units, traits
 * and items, for the lesson pictures: a board with tough units in front and
 * ranged units behind, the traits that team switches on, a shop, a bench and
 * the player list. Everything is picked by cost, range and shared traits from
 * the saved set files, never by name, so a new set needs no code change.
 * It is an illustration: it never comes from a live game.
 */
export type DemoBoardUnit = { unit: UnitView; row: number; col: number; stars: number; items: ItemView[] };

export type DemoPlayer = {
  name: string;
  health: number;
  you: boolean;
  level: number;
  /** A generic tactician picture (data/companions.json), or null: a plain ringed circle. */
  picture: string | null;
  /** The player you fight next (crossed swords under their health). */
  next: boolean;
};

export type DemoScreen = {
  stage: string;
  /** One entry per round of the shown stage, from data/rules.json. */
  rounds: StageRound[];
  /** Seconds left on the round's clock. */
  seconds: number;
  level: number;
  /** Experience towards the next level. */
  xp: { have: number; need: number };
  /** Shop odds at this level, one share per cost (index 0 = cost 1), from the set's saved odds. */
  odds: number[];
  gold: number;
  winStreak: number;
  board: DemoBoardUnit[];
  bench: UnitView[];
  shop: UnitView[];
  traits: DemoTrait[];
  /** What waits in the item storage, the column at the far left. */
  itemBench: ItemView[];
  /** Trait icons by trait id, for the trait names on shop cards. */
  traitIcons: Record<string, string | null>;
  players: DemoPlayer[];
  costs: { xp: number; reroll: number };
};

/** The pretend numbers on the picture. Nothing reads them but the drawing. */
const SCENE = {
  stage: "3-5",
  seconds: 21,
  level: 6,
  xp: 12,
  gold: 32,
  winStreak: 2,
  /** The stage's played fights, matching the win streak (the carousel at 3-4 has no fight, so it does not break it). */
  results: { "3-1": "lost", "3-2": "won", "3-3": "won" },
  /** Health of the eight players, highest first; `youAt` is the player's place in that list. */
  health: [94, 88, 81, 72, 66, 51, 38, 17],
  youAt: 2,
  /** Each player's level, in the same order. */
  levels: [7, 6, 6, 6, 5, 6, 5, 4],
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

  const kit = toSandboxKit(lookup);
  const pictures = tacticianPictures(companionsFile(), SCENE.health.length);

  return {
    stage: SCENE.stage,
    rounds: withResults(stageRounds(SCENE.stage), SCENE.results),
    seconds: SCENE.seconds,
    level: SCENE.level,
    xp: { have: SCENE.xp, need: xpToNextLevel(SCENE.level) },
    odds: shopOddsFor(SCENE.level, kit.rules),
    gold: SCENE.gold,
    winStreak: SCENE.winStreak,
    board,
    bench,
    shop,
    traits,
    itemBench,
    traitIcons: Object.fromEntries(catalog.traits.map((t) => [t.id, t.iconUrl])),
    players: SCENE.health.map((health, i) => ({
      name: i === SCENE.youAt ? "You" : `Player ${i < SCENE.youAt ? i + 2 : i + 1}`,
      health,
      you: i === SCENE.youAt,
      level: SCENE.levels[i] ?? SCENE.level,
      picture: pictures[i]?.imageUrl ?? null,
      next: i === SCENE.youAt + 1,
    })),
    costs: { xp: rules.xpCost, reroll: rules.rerollCost },
  };
}
