import rules from "@/data/rules.json";
import { getLevelling, roundKey, type LevelRow } from "@/lib/levelling";

/**
 * What a lost fight costs (data/rules.json, owner 2026-11-12): the stage's
 * base damage (`playerDamageBaseByStage`, stages 1 to 8; later stages use the
 * last value) plus `playerDamagePerUnit` for each enemy unit still standing,
 * whatever its cost or star level.
 */
export function stageBaseDamage(stage: number): number {
  const bases = rules.playerDamageBaseByStage;
  return bases[Math.min(Math.max(stage, 1), bases.length) - 1];
}

export function lossDamage(stage: number, survivors: number): number {
  return stageBaseDamage(stage) + rules.playerDamagePerUnit * Math.max(0, survivors);
}

/**
 * The first stage with fights against other players: the first whose base
 * damage is above 0. Stage 1 is the opening encounter and monster rounds
 * (data/rules.json `stageOneRounds`, `openingEncounterRound`), so a lost
 * fight costs nothing there.
 */
export function firstPlayerFightStage(): number {
  const i = rules.playerDamageBaseByStage.findIndex((base) => base > 0);
  return i < 0 ? 1 : i + 1;
}

/** The first stage after the first player fight stage whose base damage is higher: where losses start to cost more. */
export function lossRiseStage(): number {
  const first = firstPlayerFightStage();
  const bases = rules.playerDamageBaseByStage;
  const i = bases.findIndex((base, at) => at + 1 > first && base > bases[first - 1]);
  return i < 0 ? first : i + 1;
}

/** The stage from which a single loss knocks out a player at full health. */
export function knockoutStage(): number {
  const i = rules.playerDamageBaseByStage.findIndex((base) => base >= rules.startingHealth);
  return i < 0 ? rules.playerDamageBaseByStage.length : i + 1;
}

/** The lesson's worked examples: [stage, enemy units left], named `lossStage<S>With<N>Units`. */
export const LOSS_EXAMPLES: readonly [number, number][] = [
  [2, 2],
  [3, 4],
  [4, 3],
  [5, 3],
];

/**
 * Placeholders for lesson text: `damageStageN` (base, stages 1 to 8),
 * `knockoutStage` and `knockoutDamage` (the first base that is at least the
 * starting health), `lossRiseStage` (where losses start to cost more) and the
 * worked examples in LOSS_EXAMPLES.
 */
export function playerDamagePlaceholders(): Record<string, number> {
  const stage = knockoutStage();
  const out: Record<string, number> = { knockoutStage: stage, knockoutDamage: stageBaseDamage(stage), lossRiseStage: lossRiseStage() };
  for (const [s, n] of LOSS_EXAMPLES) out[`lossStage${s}With${n}Units`] = lossDamage(s, n);
  rules.playerDamageBaseByStage.forEach((base, i) => {
    out[`damageStage${i + 1}`] = base;
  });
  return out;
}

/** The rules the reachable-health checks read (data/rules.json); passed in so pure checks can take a test's rules. */
export type HealthReachRules = Pick<
  typeof rules,
  "startingHealth" | "carouselRound" | "monsterRound" | "playerDamageBaseByStage" | "playerDamagePerUnit" | "enemyUnitsAbovePace"
>;

/** A player fight: its stage and its round in that stage. */
export type FightRound = { stage: number; round: number };

/**
 * The player fights before a round, oldest first: stage 1 has none (the
 * opening encounter and monster rounds), later stages fight every round but
 * the carousel and the monster round. The round itself is not counted: its
 * moment (an augment pick, a shop) comes before its fight.
 */
export function fightRoundsBefore(round: string, r: Pick<HealthReachRules, "carouselRound" | "monsterRound"> = rules): FightRound[] {
  const m = /^(\d+)-(\d+)$/.exec(round);
  if (!m) return [];
  const [stage, at] = [Number(m[1]), Number(m[2])];
  const out: FightRound[] = [];
  for (let s = firstPlayerFightStage(); s <= stage; s++) {
    const last = s < stage ? Math.max(r.carouselRound, r.monsterRound) : at - 1;
    for (let n = 1; n <= last; n++) if (n !== r.carouselRound && n !== r.monsterRound) out.push({ stage: s, round: n });
  }
  return out;
}

/** The stage of each player fight before a round, oldest first (see fightRoundsBefore). */
export function fightsBefore(round: string, r: Pick<HealthReachRules, "carouselRound" | "monsterRound"> = rules): number[] {
  return fightRoundsBefore(round, r).map((f) => f.stage);
}

/**
 * The most enemy units that can still stand after a fight lost in this
 * round: the highest level data/levelling.json reaches by then (any column,
 * the first round of a range) plus `enemyUnitsAbovePace` (one level ahead of
 * that pace and one extra team slot). Losing with the whole enemy team alive
 * is already the worst case, so this bound is generous on purpose.
 */
export function enemyTeamCap(fight: FightRound, r: Pick<HealthReachRules, "enemyUnitsAbovePace"> = rules, pace: readonly LevelRow[] = getLevelling().normal): number {
  const key = fight.stage * 10 + fight.round;
  const earliest = (row: LevelRow) => Math.min(...[row.winning, row.mixed, row.losing].map(roundKey));
  const reached = pace.filter((row) => earliest(row) <= key).map((row) => row.level);
  const level = reached.length > 0 ? Math.max(...reached) : Math.min(...pace.map((row) => row.level)) - 1;
  return level + r.enemyUnitsAbovePace;
}

/**
 * A streak as the latest results, oldest first: a loss streak of 3 is "LLL",
 * a win streak of 2 "WW", and when more fights came before (`fights`), the one
 * just before the streak went the other way, or the streak would be longer
 * ("WLLL"). 0 is no streak: nothing known.
 */
export function streakResults(streak: number, fights = 0): string {
  if (streak === 0) return "";
  const run = (streak > 0 ? "W" : "L").repeat(Math.abs(streak));
  return fights > Math.abs(streak) ? (streak > 0 ? "L" : "W") + run : run;
}

/**
 * The health a player can have at the start of `round` by the damage rules,
 * given `known`, the latest results as W and L, oldest first (the last fights
 * before the round; earlier fights are unknown):
 * - `min`: every fight not known as a win was lost, each with the most enemy
 *   units the round allows left standing (`enemyTeamCap`);
 * - `max`: only the known losses cost health, each the stage's base damage
 *   plus one unit (a lost fight leaves at least one enemy unit standing).
 * `fights` is how many player fights come before the round.
 */
export function healthRange(round: string, known = "", r: HealthReachRules = rules): { min: number; max: number; fights: number } {
  const fights = fightRoundsBefore(round, r);
  const results = fights.length === 0 ? [] : [...known.slice(-fights.length)];
  const offset = fights.length - results.length;
  const bases = r.playerDamageBaseByStage;
  const base = (stage: number) => bases[Math.min(Math.max(stage, 1), bases.length) - 1];
  let most = 0;
  let least = 0;
  fights.forEach((f, i) => {
    const result = i >= offset ? results[i - offset] : "?";
    if (result !== "W") most += base(f.stage) + r.playerDamagePerUnit * enemyTeamCap(f, r);
    if (result === "L") least += base(f.stage) + r.playerDamagePerUnit;
  });
  return { min: r.startingHealth - most, max: r.startingHealth - least, fights: fights.length };
}

/**
 * Why a stated health can't happen at `round` (null when it can): more
 * results than fights so far, lower than every fight lost with the biggest
 * boards of the time allows, or higher than the stated losses allow.
 */
export function healthProblem(round: string, health: number, known = "", r: HealthReachRules = rules): string | null {
  const range = healthRange(round, known, r);
  const losses = [...known].filter((c) => c === "L").length;
  if (known.length > range.fights) return `${known.length} results, but only ${range.fights} player fights come before ${round}`;
  if (health < range.min) return `health ${health} at ${round} is lower than the damage rules allow (at least ${range.min}, with every fight${known.includes("W") ? " not won" : ""} lost to the biggest boards of the time)`;
  if (health > range.max) return `health ${health} at ${round} is higher than ${losses} lost fights allow (at most ${range.max})`;
  return null;
}
