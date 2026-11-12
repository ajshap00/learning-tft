import type { ItemView, UnitView } from "@/lib/sets/catalog";

/**
 * Whether a damage item suits a unit's damage type, from the unit's role
 * (Attack, Magic or Hybrid, from set data) and the item's saved stat words.
 * The unit-classes lesson teaches the rule: attack damage makes Attack units
 * stronger, ability power makes Magic units stronger, Hybrid units use both.
 * Attack speed, mana and defensive stats suit any damage type here.
 */
export type DamageFit = "fits" | "mismatch" | "unknown";

const ATTACK_WORDS = ["attack damage", "critical strike chance"];
const MAGIC_WORDS = ["ability power"];

export function damageFit(item: Pick<ItemView, "statWords">, unit: Pick<UnitView, "role">): DamageFit {
  const words = item.statWords ?? [];
  if (!unit.role || words.length === 0) return "unknown";
  const attack = words.some((w) => ATTACK_WORDS.includes(w));
  const magic = words.some((w) => MAGIC_WORDS.includes(w));
  if (unit.role.damage === "hybrid" || attack === magic) return "fits";
  if (attack) return unit.role.damage === "attack" ? "fits" : "mismatch";
  return unit.role.damage === "magic" ? "fits" : "mismatch";
}

/** The damage type an item leans to, if any: "attack" for attack damage or crit, "magic" for ability power. */
export function itemDamageLean(item: Pick<ItemView, "statWords">): "attack" | "magic" | null {
  const words = item.statWords ?? [];
  const attack = words.some((w) => ATTACK_WORDS.includes(w));
  const magic = words.some((w) => MAGIC_WORDS.includes(w));
  return attack === magic ? null : attack ? "attack" : "magic";
}
