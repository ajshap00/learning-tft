export type StageRound = { stage: number; round: number; label: string };

/**
 * Converts Riot's last_round (rounds counted from the start of the game) into
 * the stage-round label players see, like 3-2. Stage 1 has 4 rounds; every
 * later stage has 7. Checked against 20 live matches on 2026-11-11.
 */
export function lastRoundToStage(lastRound: number): StageRound {
  if (!Number.isInteger(lastRound) || lastRound < 1) {
    throw new RangeError(`last_round must be a whole number of 1 or more, got ${lastRound}`);
  }
  if (lastRound <= 4) return { stage: 1, round: lastRound, label: `1-${lastRound}` };
  const stage = 2 + Math.floor((lastRound - 5) / 7);
  const round = ((lastRound - 5) % 7) + 1;
  return { stage, round, label: `${stage}-${round}` };
}
