import rules from "@/data/rules.json";
import type { SetLookup, SetUnit } from "./lookup";

/**
 * A made-up moment of a game, built from the current set's real units, traits
 * and items, for the lesson pictures: a board with tough units in front and
 * ranged units behind, the traits that team switches on, a shop, a bench and
 * the player list. Everything is picked by cost, range and shared traits from
 * the saved set files, never by name, so a new set needs no code change.
 * It is an illustration: it never comes from a live game.
 */
export type DemoItem = { name: string; imageUrl: string | null };

export type DemoUnit = {
  id: string;
  name: string;
  cost: number;
  imageUrl: string | null;
  /** Square portrait, face centred, when downloaded. */
  iconUrl: string | null;
  /** Trait names. */
  traits: string[];
  /** Attacks from a distance, so it belongs in the back rows. */
  ranged: boolean;
  mana: number | null;
  ability: { name: string; text: string } | null;
};

export type DemoBoardUnit = { unit: DemoUnit; row: number; col: number; stars: number; items: DemoItem[] };

export type DemoTrait = {
  id: string;
  name: string;
  imageUrl: string | null;
  count: number;
  /** Units needed for the next step, or null at the last step. */
  nextAt: number | null;
  /** Switched on: the count reached the first breakpoint. */
  active: boolean;
  /** What the trait does. */
  summary: string;
  steps: { units: number; text: string }[];
  /** Every unit in the set with this trait; `onBoard` marks the ones in the picture. */
  members: { name: string; iconUrl: string | null; onBoard: boolean }[];
};

export type DemoScreen = {
  stage: string;
  level: number;
  gold: number;
  winStreak: number;
  board: DemoBoardUnit[];
  bench: DemoUnit[];
  shop: DemoUnit[];
  traits: DemoTrait[];
  itemBench: DemoItem[];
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
  /** A unit this many spaces away or more attacks from range. */
  rangedFrom: 2,
  maxCost: 4,
  shopCosts: [1, 1, 2, 2, 3],
} as const;

export function toDemoUnit(unit: SetUnit, lookup: SetLookup): DemoUnit {
  return {
    id: unit.id,
    name: unit.name,
    cost: unit.cost,
    imageUrl: unit.imageUrl,
    iconUrl: unit.iconUrl,
    traits: unit.traits.map((id) => lookup.trait(id)?.name).filter((n): n is string => Boolean(n)),
    ranged: (unit.range ?? 1) >= SCENE.rangedFrom,
    mana: unit.mana,
    ability: unit.ability,
  };
}

/**
 * Picks the team: the trait whose members give the most balanced line-up
 * (melee units for the front, ranged for the back), topped up with units
 * that share a trait with it.
 */
function pickTeam(lookup: SetLookup, size: number): SetUnit[] {
  const pool = lookup.setUnits().filter((u) => u.cost <= SCENE.maxCost && u.imageUrl);
  const isRanged = (u: SetUnit) => (u.range ?? 1) >= SCENE.rangedFrom;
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

/** Null when the set has no details file (no traits or ranges to build a believable board from). */
export function toDemoScreen(lookup: SetLookup): DemoScreen | null {
  const team = pickTeam(lookup, SCENE.level);
  if (team.length < 2) return null;

  const front = team.filter((u) => (u.range ?? 1) < SCENE.rangedFrom).sort((a, b) => b.cost - a.cost);
  const back = team.filter((u) => (u.range ?? 1) >= SCENE.rangedFrom).sort((a, b) => b.cost - a.cost);
  const finished = lookup
    .recipes()
    .filter((r) => r.item.imageUrl)
    .map((r) => ({ name: r.item.name, imageUrl: r.item.imageUrl }));
  const carryItems = finished.slice(0, rules.itemsPerUnit);
  const tankItems = finished.slice(rules.itemsPerUnit, rules.itemsPerUnit + 1);

  const board: DemoBoardUnit[] = [
    ...front.slice(0, SCENE.frontCols.length).map((unit, i) => ({
      unit: toDemoUnit(unit, lookup),
      row: SCENE.frontRow,
      col: SCENE.frontCols[i],
      stars: i === 0 ? 2 : 1,
      items: i === 0 ? tankItems : [],
    })),
    ...back.slice(0, SCENE.backCols.length).map((unit, i) => ({
      unit: toDemoUnit(unit, lookup),
      row: SCENE.backRow,
      col: SCENE.backCols[i],
      stars: i === 0 ? 2 : 1,
      items: i === 0 ? carryItems : [],
    })),
  ];

  const onBoard = new Set(board.map((b) => b.unit.id));
  const counts = new Map<string, number>();
  for (const unit of team) {
    if (!onBoard.has(unit.id)) continue;
    for (const id of unit.traits) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const traits: DemoTrait[] = [...counts.entries()]
    .map(([id, count]) => {
      const trait = lookup.trait(id);
      const breakpoints = trait?.breakpoints ?? [];
      return {
        id,
        name: trait?.name ?? "",
        imageUrl: trait?.imageUrl ?? null,
        count,
        nextAt: breakpoints.find((n) => n > count) ?? null,
        active: breakpoints.length > 0 && count >= breakpoints[0],
        summary: trait?.summary ?? "",
        steps: trait?.steps ?? [],
        members: lookup
          .setUnits()
          .filter((u) => u.traits.includes(id))
          .map((u) => ({ name: u.name, iconUrl: u.iconUrl, onBoard: onBoard.has(u.id) })),
      };
    })
    .filter((t) => t.name)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 7);

  const spare = lookup.setUnits().filter((u) => u.imageUrl && !onBoard.has(u.id));
  const shop: DemoUnit[] = [];
  for (const cost of SCENE.shopCosts) {
    const pick = spare.find((u) => u.cost === cost && !shop.some((s) => s.id === u.id));
    if (pick) shop.push(toDemoUnit(pick, lookup));
  }
  // The bench holds a second copy of a unit on the board (on its way to an upgrade) and one spare.
  const bench = [board[1]?.unit, shop.length > 0 ? toDemoUnit(spare[spare.length - 1], lookup) : undefined].filter(
    (u): u is DemoUnit => Boolean(u),
  );

  const itemBench = lookup
    .componentIds()
    .map((id) => lookup.item(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.imageUrl))
    .slice(0, 2)
    .map((item) => ({ name: item.name, imageUrl: item.imageUrl }));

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
