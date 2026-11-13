import { AREA_WEIGHTS, LETTER_CUTOFFS, PARTIAL_GRADE, RATING_CONFIG_VERSION } from "@/config/rating";
import { AREA_SCORERS, letterFor, round1 } from "./areas";
import { lobbyLine, teamNotes } from "./notes";
import { summarize } from "./summary";
import {
  AREA_KEYS,
  type AreaKey,
  type AreaResult,
  type GameGrade,
  type GradeInput,
  type GradeLetter,
} from "./types";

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

const LETTER_ORDER: GradeLetter[] = [...LETTER_CUTOFFS.map((c) => c.letter), "D"];

export function missingAreaCount(areas: AreaResult[]): number {
  return areas.filter((area) => area.status !== "graded").length;
}

/** The letter for an overall score, held back when too many areas had no data. */
export function letterForGame(overall: number, areas: AreaResult[]): GradeLetter {
  const letter = letterFor(overall);
  if (missingAreaCount(areas) < PARTIAL_GRADE.capFromMissingAreas) return letter;
  const best = LETTER_ORDER.indexOf(PARTIAL_GRADE.highestLetter);
  return LETTER_ORDER.indexOf(letter) < best ? PARTIAL_GRADE.highestLetter : letter;
}

/** True when the shown letter is lower than the number alone would give, because data was missing. */
export function isLetterCapped(grade: { overall: number; areas: AreaResult[] }): boolean {
  return letterForGame(grade.overall, grade.areas) !== letterFor(grade.overall);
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
    letter: letterForGame(overall, areas),
    areas,
    summary: {
      ...summarize(areas, {
        level: input.player.level,
        unitCount: input.player.units.length,
        placement: input.player.placement,
      }),
      teamNotes: teamNotes(input),
      lobby: lobbyLine(input),
    },
    configVersion: RATING_CONFIG_VERSION,
  };
}
