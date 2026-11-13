import { BOARD_STYLE, ITEM_STATS, ITEMS, RANDOM_ITEMS_TEXT, TEAM, UPGRADES } from "@/config/rating";
import type { RoleJob } from "@/lib/sets/roles";
import type { BoardStyle, GradeItem, GradeUnit, ItemDamage, ItemRoleKind, NamedUnit, RoleSide } from "./types";

/**
 * Board words for the coaching grade (docs/rating-spec.md, "Board words"):
 * item kinds for roles, role sides, carry and tank, board style and upgrade
 * value. Pure: everything comes from the grade input and config/rating.ts.
 */

/** What an item does for a role, from its saved stat keys, kind and text. */
export function itemRoleKind(item: {
  stats?: readonly string[];
  category?: string;
  description?: string | null;
}): ItemRoleKind {
  if (item.description && RANDOM_ITEMS_TEXT.test(item.description)) return "random";
  if (item.category === "emblem" || item.category === "tactician" || item.category === "support") return "flexible";
  const stats = new Set(item.stats ?? []);
  const offensive = ITEM_STATS.offensive.filter((key) => stats.has(key)).length;
  const defensive = ITEM_STATS.defensive.filter((key) => stats.has(key)).length;
  if (offensive > defensive) return "offensive";
  if (defensive > offensive) return "defensive";
  return "flexible";
}

/**
 * Which damage an offensive item feeds (ITEM_STATS): attack when it gives
 * attack damage and no ability power; magic when it gives ability power and
 * neither attack damage nor attack speed; otherwise both ("mixed"). Null when
 * it gives neither attack damage nor ability power (it suits any carry).
 */
export function itemDamage(stats: readonly string[] | undefined): ItemDamage | null {
  const set = new Set(stats ?? []);
  const has = (keys: readonly string[]) => keys.some((key) => set.has(key));
  const attack = has(ITEM_STATS.attack);
  const magic = has(ITEM_STATS.magic);
  if (attack && !magic) return "attack";
  if (magic && !attack && !has(ITEM_STATS.suitsBoth)) return "magic";
  return attack || magic ? "mixed" : null;
}

/** Tanks play in front, casters and marksmen behind; fighters, assassins, specialists and unknown roles either. */
export function roleSide(job: RoleJob | "unknown"): RoleSide {
  if (job === "tank") return "front";
  if (job === "caster" || job === "marksman") return "back";
  return "either";
}

export function unitValue(unit: GradeUnit): number {
  const multipliers = TEAM.starMultipliers;
  const index = Math.min(Math.max(unit.stars, 1), multipliers.length) - 1;
  return unit.cost * multipliers[index];
}

export function boardValue(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + unitValue(unit), 0);
}

/** One unit's upgrade value: its cost × the factor for its star level (2-star 1, 3-star 3). */
export function unitUpgradeValue(unit: GradeUnit): number {
  const factors = UPGRADES.starFactors;
  const index = Math.min(Math.max(unit.stars, 1), factors.length) - 1;
  return unit.cost * factors[index];
}

/** Upgrade value of a board: each 2-star counts its cost, each 3-star three times its cost. */
export function upgradeValue(units: GradeUnit[]): number {
  return units.reduce((sum, unit) => sum + unitUpgradeValue(unit), 0);
}

export function named(unit: GradeUnit): NamedUnit {
  return { name: unit.name ?? unit.characterId, cost: unit.cost, stars: unit.stars };
}

export function finishedItems(unit: GradeUnit): GradeItem[] {
  return unit.items.filter((item) => !item.isComponent);
}

/** True when the unit holds an item that equips random items: its items are not judged. */
export function holdsRandomItems(unit: GradeUnit): boolean {
  return unit.items.some((item) => item.kind === "random");
}

/** Finished items of one kind on a unit (none for a holder of random items). */
export function itemsOfKind(unit: GradeUnit, kind: "offensive" | "defensive"): GradeItem[] {
  if (holdsRandomItems(unit)) return [];
  return finishedItems(unit).filter((item) => item.kind === kind);
}

/** The unit holding the most items of a kind (at least ITEMS.kindHolderItems), ties to the more valuable unit. */
function mostItemsOf(units: GradeUnit[], kind: "offensive" | "defensive"): GradeUnit | null {
  let best: GradeUnit | null = null;
  let bestCount = 0;
  for (const unit of units) {
    const count = itemsOfKind(unit, kind).length;
    if (count < ITEMS.kindHolderItems) continue;
    if (!best || count > bestCount || (count === bestCount && unitValue(unit) > unitValue(best))) {
      best = unit;
      bestCount = count;
    }
  }
  return best;
}

/** The carry: the unit holding the most offensive items. */
export function findCarry(units: GradeUnit[]): GradeUnit | null {
  return mostItemsOf(units, "offensive");
}

/** The tank: the unit holding the most defensive items. */
export function findTank(units: GradeUnit[]): GradeUnit | null {
  return mostItemsOf(units, "defensive");
}

/**
 * The main carry (Items): the unit, not a tank, holding the most finished
 * items that are not defensive, then the most finished items, ties to the more
 * valuable unit. When only tanks hold items, the tank holding the most. Null
 * when no unit holds a finished item.
 */
export function findMainCarry(units: GradeUnit[]): GradeUnit | null {
  const holders = units.filter((unit) => finishedItems(unit).length > 0);
  const pool = holders.some((unit) => unit.side !== "front") ? holders.filter((unit) => unit.side !== "front") : holders;
  const rank = (unit: GradeUnit) => [
    finishedItems(unit).filter((item) => item.kind !== "defensive").length,
    finishedItems(unit).length,
    unitValue(unit),
  ];
  let best: GradeUnit | null = null;
  for (const unit of pool) {
    if (!best) {
      best = unit;
      continue;
    }
    const [a, b] = [rank(unit), rank(best)];
    const diff = a.map((value, i) => value - b[i]).find((d) => d !== 0) ?? 0;
    if (diff > 0) best = unit;
  }
  return best;
}

/** Reroll, high-cost or standard, from the final board alone. */
export function boardStyle(units: GradeUnit[]): BoardStyle {
  const lowThreeStars = units.filter((u) => u.stars >= 3 && u.cost > 0 && u.cost <= BOARD_STYLE.rerollMaxCost);
  const itemized = lowThreeStars.filter((u) => finishedItems(u).length >= BOARD_STYLE.rerollCarryItems);
  if (itemized.length > 0 || lowThreeStars.length >= BOARD_STYLE.rerollThreeStars) {
    const from = itemized.length > 0 ? itemized : lowThreeStars;
    return { kind: "reroll", rerollCost: Math.max(...from.map((u) => u.cost)) };
  }
  const highCost = units.filter((u) => u.cost >= BOARD_STYLE.highCostFrom).length;
  if (units.length > 0 && highCost >= units.length * BOARD_STYLE.highCostShare) {
    return { kind: "high-cost", rerollCost: null };
  }
  return { kind: "standard", rerollCost: null };
}

export const STANDARD_STYLE: BoardStyle = { kind: "standard", rerollCost: null };
