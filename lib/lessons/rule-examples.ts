import rules from "@/data/rules.json";

/** The rules.json values these placeholders are worked out from. */
export type RuleExampleInput = Pick<
  typeof rules,
  | "healthStarMultipliers"
  | "attackDamageStarMultipliers"
  | "copiesToUpgrade"
  | "copiesForThreeStar"
  | "poolCopiesCost1"
  | "poolCopiesCost2"
  | "poolCopiesCost3"
  | "poolCopiesCost4"
  | "poolCopiesCost5"
  | "interestPerGold"
  | "interestPerStep"
  | "baseIncome"
  | "upgradedSellLoss"
  | "fullSellBackCost"
>;

/** Worked pool examples in lesson and quiz text: [unit cost, copies already taken], named `poolLeftCost<C>With<N>Taken`. */
export const POOL_EXAMPLES: readonly [number, number][] = [
  [3, 10],
  [3, 16],
  [4, 5],
  [4, 8],
  [5, 2],
];

/** Copies already held in worked examples, named `toTwoStarWith<N>Held` (below a 2-star only) and `toThreeStarWith<N>Held`. */
export const HELD_EXAMPLES: readonly number[] = [1, 2, 4];

/** Interest steps in worked examples, named `interestStep<N>Gold` (the gold that reaches step N) and `goldBelowInterestStep<N>` (1 gold short of it). */
export const INTEREST_STEP_EXAMPLES: readonly number[] = [2, 3];

/** Unit costs in worked sell examples, named `twoStarCost<C>Gold` (what its copies cost) and `twoStarCost<C>Sell` (what the 2-star sells for). */
export const SELL_EXAMPLES: readonly number[] = [3];

/** A star multiplier as lesson text shows it: one decimal at most ("1.8", "1.5", "2"). */
const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * Placeholders worked out from data/rules.json, so lesson text never types a
 * game number: `healthMultiplier<S>Star` and `attackDamageMultiplier<S>Star`
 * (each star level above 1, against one copy), `poolLeftCost<C>With<N>Taken`
 * (copies of a C-cost unit still in the pool once N are taken, POOL_EXAMPLES),
 * `toTwoStarWith<N>Held` / `toThreeStarWith<N>Held` (copies still needed
 * with N held, HELD_EXAMPLES), `interestStep<N>Gold` / `goldBelowInterestStep<N>`
 * (INTEREST_STEP_EXAMPLES), `incomeWithOneInterestStep` (base income plus one
 * step of interest) and `twoStarCost<C>Gold` / `twoStarCost<C>Sell`
 * (SELL_EXAMPLES; units costing up to fullSellBackCost lose nothing).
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
  for (const step of INTEREST_STEP_EXAMPLES) {
    out[`interestStep${step}Gold`] = step * data.interestPerGold;
    out[`goldBelowInterestStep${step}`] = step * data.interestPerGold - 1;
  }
  out.incomeWithOneInterestStep = data.baseIncome + data.interestPerStep;
  for (const cost of SELL_EXAMPLES) {
    const paid = data.copiesToUpgrade * cost;
    out[`twoStarCost${cost}Gold`] = paid;
    out[`twoStarCost${cost}Sell`] = cost <= data.fullSellBackCost ? paid : paid - data.upgradedSellLoss;
  }
  return out;
}
