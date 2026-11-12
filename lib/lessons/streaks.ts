import rules from "@/data/rules.json";

/**
 * The streak picture's logic: a list of made-up fight results, the streak
 * they make (the run of the same result at the end) and the streak gold it
 * pays, from data/rules.json (3 or 4 in a row +1, 5 +2, 6 or more +3).
 * Health drops on losses by example numbers that grow later in the game.
 * Nothing here reads a live game.
 */

export type FightResult = "win" | "loss";

export type Streak = { kind: FightResult | null; length: number };

/** A streak length where the bonus grows, and the gold it pays from there on. */
export type StreakStep = { from: number; gold: number };

/** The real steps, from data/rules.json; the last pays `maxStreakGold`. */
export const STREAK_STEPS: StreakStep[] = [
  { from: rules.streakStep1Length, gold: rules.streakStep1Gold },
  { from: rules.streakStep2Length, gold: rules.streakStep2Gold },
  { from: rules.streakStep3Length, gold: rules.maxStreakGold },
];

/** Most rounds the picture plays before it asks to start again. */
export const MAX_ROUNDS = 10;

/** The run of the same result at the end of the list. */
export function streakOf(results: readonly FightResult[]): Streak {
  const last = results[results.length - 1];
  if (!last) return { kind: null, length: 0 };
  let length = 0;
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) length++;
  return { kind: last, length };
}

/** Bonus gold a round for a streak this long (0 below the first step). */
export function streakGold(length: number): number {
  let gold = 0;
  for (const step of STREAK_STEPS) if (length >= step.from) gold = step.gold;
  return gold;
}

/** "3-4 in a row", "5 in a row", "6+ in a row": the lengths each step covers. */
export function stepLengths(i: number): string {
  const from = STREAK_STEPS[i].from;
  const next = STREAK_STEPS[i + 1]?.from;
  if (next === undefined) return `${from}+ in a row`;
  return next - 1 > from ? `${from}-${next - 1} in a row` : `${from} in a row`;
}

/** Example health lost in round `n` (1-based): small early, more later. */
export function exampleDamage(n: number): number {
  return 2 + n;
}

/** Example health after these results, starting from `start`, never below 0. */
export function healthAfter(results: readonly FightResult[], start: number): number {
  let health = start;
  results.forEach((result, i) => {
    if (result === "loss") health -= exampleDamage(i + 1);
  });
  return Math.max(0, health);
}

/** Add one round; once MAX_ROUNDS are played the list stays as it is. */
export function addRound(results: readonly FightResult[], result: FightResult): FightResult[] {
  return results.length >= MAX_ROUNDS ? [...results] : [...results, result];
}
