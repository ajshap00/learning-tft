import rules from "@/data/rules.json";

/** The rules.json values these placeholders are worked out from. */
export type RuleExampleInput = Pick<
  typeof rules,
  "healthStarMultipliers" | "attackDamageStarMultipliers" | "copiesToUpgrade" | "copiesForThreeStar" | "poolCopiesCost1" | "poolCopiesCost2" | "poolCopiesCost3" | "poolCopiesCost4" | "poolCopiesCost5"
>;

/** Worked pool examples in lesson and quiz text: [unit cost, copies already taken], named `poolLeftCost<C>With<N>Taken`. */
export const POOL_EXAMPLES: readonly [number, number][] = [
  [3, 10],
  [3, 16],
  [4, 8],
  [5, 2],
];

/** Copies already held in worked examples, named `toTwoStarWith<N>Held` (below a 2-star only) and `toThreeStarWith<N>Held`. */
export const HELD_EXAMPLES: readonly number[] = [1, 2, 4];

/** A star multiplier as lesson text shows it: one decimal at most ("1.8", "1.5", "2"). */
const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * Placeholders worked out from data/rules.json, so lesson text never types a
 * game number: `healthMultiplier<S>Star` and `attackDamageMultiplier<S>Star`
 * (each star level above 1, against one copy), `poolLeftCost<C>With<N>Taken`
 * (copies of a C-cost unit still in the pool once N are taken, POOL_EXAMPLES),
 * and `toTwoStarWith<N>Held` / `toThreeStarWith<N>Held` (copies still needed
 * with N held, HELD_EXAMPLES).
 */
export function ruleExamplePlaceholders(data: RuleExampleInput = rules): Record<string, number> {
  const out: Record<string, number> = {};
  const multipliers = (name: string, values: readonly number[]) =>
    values.forEach((value, i) => {
      if (i > 0) out[`${name}${i + 1}Star`] = oneDecimal(value);
    });
  multipliers("healthMultiplier", data.healthStarMultipliers);
  multipliers("attackDamageMultiplier", data.attackDamageStarMultipliers);
  for (const [cost, taken] of POOL_EXAMPLES) {
    const pool = data[`poolCopiesCost${cost}` as keyof RuleExampleInput];
    if (typeof pool !== "number") throw new Error(`data/rules.json has no poolCopiesCost${cost}`);
    out[`poolLeftCost${cost}With${taken}Taken`] = Math.max(0, pool - taken);
  }
  for (const held of HELD_EXAMPLES) {
    if (held < data.copiesToUpgrade) out[`toTwoStarWith${held}Held`] = data.copiesToUpgrade - held;
    out[`toThreeStarWith${held}Held`] = Math.max(0, data.copiesForThreeStar - held);
  }
  return out;
}
