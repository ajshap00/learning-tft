import { damageFit, itemDamageLean } from "@/lib/game/item-fit";
import type { ItemStatKind, ItemView, UnitView } from "@/lib/sets/catalog";
import { roleName } from "@/lib/sets/roles";

/**
 * The item hand-out picture's logic: a small team with a carry, a main tank
 * and a few others (roles by range and cost, never by name), a bench of
 * finished items whose saved stats are all offensive or all defensive, and
 * a short verdict for each item given out. Nothing here reads a live game.
 */

export type HandoutRole = "carry" | "tank" | "other";

export type HandoutUnit = { unit: UnitView; role: HandoutRole; row: number; col: number };

/** Others shown beside the carry and the tank. */
const OTHERS = 3;
/** Columns filled from the centre out; the carry and the tank take the middle. */
const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];
const FRONT_ROW = 0;
const BACK_ROW = 3;

const dearFirst = (a: UnitView, b: UnitView) => b.cost - a.cost || a.name.localeCompare(b.name);

/**
 * Carry: the dearest ranged unit. Main tank: the dearest melee unit. Then up
 * to three more by cost. Melee units stand in the front row, ranged in the
 * back, from the centre out. Null without both a ranged and a melee unit.
 */
export function handoutTeam(units: readonly UnitView[]): HandoutUnit[] | null {
  const unique = units.filter((u, i) => units.findIndex((v) => v.id === u.id) === i);
  // Prefer a marksman or caster as the carry and a tank as the main tank, when roles are known.
  const firstOf = (list: UnitView[], best: (u: UnitView) => boolean) => list.filter(best)[0] ?? list[0];
  const carry = firstOf(unique.filter((u) => u.ranged).sort(dearFirst), (u) => u.role?.job === "marksman" || u.role?.job === "caster");
  const tank = firstOf(unique.filter((u) => !u.ranged).sort(dearFirst), (u) => u.role?.job === "tank");
  if (!carry || !tank) return null;
  const others = unique
    .filter((u) => u.id !== carry.id && u.id !== tank.id)
    .sort(dearFirst)
    .slice(0, OTHERS);
  const front = [tank, ...others.filter((u) => !u.ranged)];
  const back = [carry, ...others.filter((u) => u.ranged)];
  const role = (u: UnitView): HandoutRole => (u.id === carry.id ? "carry" : u.id === tank.id ? "tank" : "other");
  return [
    ...front.map((unit, i) => ({ unit, role: role(unit), row: FRONT_ROW, col: COL_ORDER[i] })),
    ...back.map((unit, i) => ({ unit, role: role(unit), row: BACK_ROW, col: COL_ORDER[i] })),
  ].sort((a, b) => ["carry", "tank", "other"].indexOf(a.role) - ["carry", "tank", "other"].indexOf(b.role));
}

/**
 * Items for the bench: three all-offensive and two all-defensive, with pictures, by name, mixed.
 * The offensive ones include an attack item and an ability power item when the set has both,
 * so a carry of either damage type has a matching item to take.
 */
export function handoutItems(recipes: readonly ItemView[], offensive = 3, defensive = 2): ItemView[] {
  const of = (kind: ItemStatKind) =>
    recipes
      .filter((i) => i.statKind === kind && i.imageUrl && i.statWords && i.statWords.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  const offAll = of("offensive");
  const leans = (["attack", "magic"] as const)
    .map((lean) => offAll.find((i) => itemDamageLean(i) === lean))
    .filter((i): i is ItemView => !!i);
  const off = [...leans, ...offAll.filter((i) => !leans.includes(i))]
    .slice(0, offensive)
    .sort((a, b) => a.name.localeCompare(b.name));
  const def = of("defensive").slice(0, defensive);
  const mixed: ItemView[] = [];
  for (let i = 0; i < Math.max(off.length, def.length); i++) {
    if (off[i]) mixed.push(off[i]);
    if (def[i]) mixed.push(def[i]);
  }
  return mixed;
}

export type Verdict = { tone: "good" | "okay" | "poor" | "full"; text: string };

/** What one hand-out does: a good match, a mismatch, or "works, but spread". */
export function verdictFor(item: ItemView, target: HandoutUnit, held: number, cap: number): Verdict {
  const name = target.unit.name;
  if (held >= cap) return { tone: "full", text: `${name} already holds ${cap} items, the most a unit can hold. Pick another unit.` };
  const kind = item.statKind;
  if (target.role === "carry") {
    if (kind !== "offensive") {
      return { tone: "poor", text: `${item.name} is a defensive item. It helps your main tank more than your carry.` };
    }
    if (damageFit(item, target.unit) === "mismatch") {
      const lean = itemDamageLean(item) === "magic" ? "ability power" : "attack damage";
      return {
        tone: "okay",
        text: `${item.name} adds ${lean}, which does little for ${name}, whose role is ${roleName(target.unit.role!)}. A damage item that matches its role fits better.`,
      };
    }
    return { tone: "good", text: `Good: ${item.name} is a damage item on your carry, ${name}.` };
  }
  if (target.role === "tank") {
    return kind === "defensive"
      ? { tone: "good", text: `Good: ${item.name} keeps your main tank, ${name}, standing longer.` }
      : { tone: "poor", text: `${item.name} is a damage item. It helps your carry more than your tank.` };
  }
  return {
    tone: "okay",
    text: `${name} can use ${item.name}, but items do the most on your carry and main tank. Spread items add up less.`,
  };
}

/** Items held per unit id. */
export type Handout = Record<string, string[]>;

/** Give an item to a unit, unless the unit is full or the item is already given. */
export function give(handout: Handout, itemId: string, unitId: string, cap: number): Handout {
  const held = handout[unitId] ?? [];
  if (held.length >= cap || Object.values(handout).some((ids) => ids.includes(itemId))) return handout;
  return { ...handout, [unitId]: [...held, itemId] };
}

export type HandoutSummary = {
  /** Items on the carry and the main tank. */
  stacked: number;
  /** Items on the other units. */
  spread: number;
  /** Items whose kind matches the job of the unit holding them (damage on carry, defence on tank). */
  matched: number;
  given: number;
};

export function summarise(handout: Handout, team: readonly HandoutUnit[], items: readonly ItemView[]): HandoutSummary {
  let stacked = 0;
  let spread = 0;
  let matched = 0;
  for (const member of team) {
    for (const id of handout[member.unit.id] ?? []) {
      const item = items.find((i) => i.id === id);
      if (member.role === "other") spread++;
      else stacked++;
      const carryMatch = member.role === "carry" && item?.statKind === "offensive" && damageFit(item, member.unit) !== "mismatch";
      if (carryMatch || (member.role === "tank" && item?.statKind === "defensive")) matched++;
    }
  }
  return { stacked, spread, matched, given: stacked + spread };
}
