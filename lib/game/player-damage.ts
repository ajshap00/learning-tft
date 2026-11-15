import rules from "@/data/rules.json";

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
 * starting health) and the worked examples in LOSS_EXAMPLES.
 */
export function playerDamagePlaceholders(): Record<string, number> {
  const stage = knockoutStage();
  const out: Record<string, number> = { knockoutStage: stage, knockoutDamage: stageBaseDamage(stage) };
  for (const [s, n] of LOSS_EXAMPLES) out[`lossStage${s}With${n}Units`] = lossDamage(s, n);
  rules.playerDamageBaseByStage.forEach((base, i) => {
    out[`damageStage${i + 1}`] = base;
  });
  return out;
}
