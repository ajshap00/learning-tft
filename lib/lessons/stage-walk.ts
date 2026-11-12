import rules from "@/data/rules.json";
import { stageRounds, type RoundRules } from "@/lib/game/stage-rounds";

/**
 * Walking through a game round by round for the second lesson's stage bar:
 * Next round steps 1-1, 1-2 ... and carries on into the next stage after a
 * stage's last round; Next stage jumps to round 1 of the next stage. Round
 * counts come from the round rules (lib/game/stage-rounds), never typed in.
 */
export type StagePosition = { stage: number; round: number };

/** The stages the picture walks through. */
export const WALK_STAGES = 5;

export const WALK_START: StagePosition = { stage: 1, round: 1 };

/** How many rounds stage `stage` has. */
export function roundsInStage(stage: number, roundRules: RoundRules = rules): number {
  return stageRounds(`${stage}-1`, roundRules).length;
}

/** One round forward (`by` 1) or back (`by` -1), crossing into the next or previous stage; stays put at either end. */
export function stepRound(at: StagePosition, by: 1 | -1, roundRules: RoundRules = rules, last = WALK_STAGES): StagePosition {
  if (by === 1) {
    if (at.round < roundsInStage(at.stage, roundRules)) return { stage: at.stage, round: at.round + 1 };
    return at.stage < last ? { stage: at.stage + 1, round: 1 } : at;
  }
  if (at.round > 1) return { stage: at.stage, round: at.round - 1 };
  return at.stage > 1 ? { stage: at.stage - 1, round: roundsInStage(at.stage - 1, roundRules) } : at;
}

/** Round 1 of the next (`by` 1) or previous (`by` -1) stage; stays put at either end. */
export function stepStage(at: StagePosition, by: 1 | -1, last = WALK_STAGES): StagePosition {
  const stage = Math.min(last, Math.max(1, at.stage + by));
  return stage === at.stage ? at : { stage, round: 1 };
}

export const isFirst = (at: StagePosition) => at.stage === 1 && at.round === 1;
export const isLast = (at: StagePosition, roundRules: RoundRules = rules, last = WALK_STAGES) =>
  at.stage === last && at.round === roundsInStage(last, roundRules);
