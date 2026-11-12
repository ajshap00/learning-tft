import rules from "@/data/rules.json";
import type { UnitStats } from "./lookup";

/**
 * A unit's health and attack damage at 1, 2 and 3 stars, worked out from its
 * 1-star value with the multipliers in data/rules.json (health 1 / 1.8 / 3.24,
 * attack damage 1 / 1.5 / 2.25). Saved per-star attack damage from the unit
 * data wins when present. Whole numbers, as the game shows them.
 */
export type StarStats = { health: number[] | null; attackDamage: number[] | null };

export function scaleByStar(value: number, multipliers: readonly number[]): number[] {
  return multipliers.map((m) => Math.round(value * m));
}

export function statsByStar(stats: Pick<UnitStats, "health" | "attackDamage" | "attackDamageByStar">): StarStats {
  return {
    health: stats.health === null ? null : scaleByStar(stats.health, rules.healthStarMultipliers),
    attackDamage: stats.attackDamageByStar?.length
      ? stats.attackDamageByStar.map(Math.round)
      : stats.attackDamage === null
        ? null
        : scaleByStar(stats.attackDamage, rules.attackDamageStarMultipliers),
  };
}
