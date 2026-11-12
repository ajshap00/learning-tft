import rules from "@/data/rules.json";
import type { UnitStats } from "./lookup";

/**
 * A unit's health and attack damage at 1, 2 and 3 stars, worked out from its
 * 1-star value with the multipliers in data/rules.json (health 1 / 1.8 / 3.24,
 * attack damage 1 / 1.5 / 2.25). Saved per-star attack damage from the unit
 * data is used only when it agrees with those multipliers; a few saved rows
 * repeat the 2-star value at 3 stars, so they are worked out instead.
 * Whole numbers, as the game shows them.
 */
export type StarStats = { health: number[] | null; attackDamage: number[] | null };

export function scaleByStar(value: number, multipliers: readonly number[]): number[] {
  return multipliers.map((m) => Math.round(value * m));
}

function attackDamageByStar(stats: Pick<UnitStats, "attackDamage" | "attackDamageByStar">): number[] | null {
  const saved = stats.attackDamageByStar;
  const base = stats.attackDamage ?? saved?.[0] ?? null;
  if (base === null) return null;
  const worked = scaleByStar(base, rules.attackDamageStarMultipliers);
  if (saved && saved.length === worked.length && saved.every((v, i) => Math.abs(v - worked[i]) <= 1)) {
    return saved.map(Math.round);
  }
  return worked;
}

export function statsByStar(stats: Pick<UnitStats, "health" | "attackDamage" | "attackDamageByStar">): StarStats {
  return {
    health: stats.health === null ? null : scaleByStar(stats.health, rules.healthStarMultipliers),
    attackDamage: attackDamageByStar(stats),
  };
}
