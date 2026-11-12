import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { WALK_STAGES, WALK_START, isFirst, isLast, roundsInStage, stepRound, stepStage } from "@/lib/lessons/stage-walk";

describe("stage walk (lesson 2 stage bar)", () => {
  it("starts at 1-1 and counts stage 1's rounds from the rules", () => {
    expect(WALK_START).toEqual({ stage: 1, round: 1 });
    expect(roundsInStage(1)).toBe(rules.stageOneRounds);
    expect(roundsInStage(2)).toBe(Math.max(rules.monsterRound, rules.carouselRound));
  });

  it("Next round walks through a stage and carries on into the next one", () => {
    expect(stepRound({ stage: 1, round: 1 }, 1)).toEqual({ stage: 1, round: 2 });
    expect(stepRound({ stage: 1, round: roundsInStage(1) }, 1)).toEqual({ stage: 2, round: 1 });
    expect(stepRound({ stage: 2, round: 1 }, -1)).toEqual({ stage: 1, round: roundsInStage(1) });
  });

  it("stays put at the ends", () => {
    expect(stepRound(WALK_START, -1)).toEqual(WALK_START);
    const end = { stage: WALK_STAGES, round: roundsInStage(WALK_STAGES) };
    expect(stepRound(end, 1)).toEqual(end);
    expect(isFirst(WALK_START)).toBe(true);
    expect(isLast(end)).toBe(true);
  });

  it("Next stage jumps to round 1 of the next stage", () => {
    expect(stepStage({ stage: 2, round: 4 }, 1)).toEqual({ stage: 3, round: 1 });
    expect(stepStage({ stage: 2, round: 4 }, -1)).toEqual({ stage: 1, round: 1 });
    expect(stepStage({ stage: WALK_STAGES, round: 2 }, 1)).toEqual({ stage: WALK_STAGES, round: 2 });
  });
});
