/**
 * The streak picture's logic: a list of made-up fight results, the streak
 * they make (the run of the same result at the end) and how big the streak
 * gold is, as a word, never an amount. Health drops on losses by example
 * numbers that grow later in the game. Nothing here reads a live game.
 */

export type FightResult = "win" | "loss";

export type Streak = { kind: FightResult | null; length: number };

/** Streak gold as a size word; the game's amounts change between sets, so none are shown. */
export type StreakGold = "none" | "small" | "bigger" | "biggest";

/**
 * Example streak lengths where the bonus grows. Made up for the picture
 * (the picture says so): the real lengths and amounts change between sets.
 */
export const STREAK_STEPS: { from: number; gold: StreakGold }[] = [
  { from: 2, gold: "small" },
  { from: 4, gold: "bigger" },
  { from: 5, gold: "biggest" },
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

/** How big the streak bonus is for a streak this long. */
export function streakGold(length: number): StreakGold {
  let gold: StreakGold = "none";
  for (const step of STREAK_STEPS) if (length >= step.from) gold = step.gold;
  return gold;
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
