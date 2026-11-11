import { AREA_WEIGHTS, RATING_CONFIG_VERSION } from "@/config/rating";
import { AREA_SCORERS, letterFor, round1 } from "./areas";
import { summarize } from "./summary";
import { AREA_KEYS, type AreaKey, type GameGrade, type GradeInput } from "./types";

export { letterFor };

/**
 * Weighted overall score, rounded to one decimal. Areas without enough data
 * (null or missing) are left out and the weights of the rest are scaled up,
 * so a game with a missing area is still graded out of 100.
 */
export function overallScore(scores: Partial<Record<AreaKey, number | null>>): number {
  let weighted = 0;
  let weights = 0;
  for (const area of AREA_KEYS) {
    const score = scores[area];
    if (score === null || score === undefined) continue;
    weighted += score * AREA_WEIGHTS[area];
    weights += AREA_WEIGHTS[area];
  }
  return weights === 0 ? 0 : round1(weighted / weights);
}

/** The private coaching grade for one game. */
export function gradeGame(input: GradeInput): GameGrade {
  const raw = AREA_KEYS.map((area) => AREA_SCORERS[area](input));
  const overall = overallScore(
    Object.fromEntries(raw.map((a) => [a.area, a.status === "graded" ? a.score : null])),
  );
  const areas = raw.map((a) => (a.status === "graded" ? { ...a, score: round1(a.score) } : a));
  return {
    overall,
    letter: letterFor(overall),
    areas,
    summary: summarize(areas),
    configVersion: RATING_CONFIG_VERSION,
  };
}
