import { gradeGame } from "@/lib/rating/grade";
import { buildGradeInput } from "@/lib/rating/input";
import type { GameGrade } from "@/lib/rating/types";
import type { RiotMatchDto } from "@/lib/riot/types";
import type { SetLookup } from "@/lib/sets/lookup";

/**
 * Grades one stored game for the linked player. Null when the game cannot be
 * graded: its set's files were never downloaded, or the player is not in it.
 * No database here, so it can be tested; lib/matches/grades.ts does the
 * reading and writing.
 */
export function gradeStoredGame(
  match: { raw: RiotMatchDto; setNumber: number },
  puuid: string,
  getLookup: (setNumber: number) => SetLookup | null,
): GameGrade | null {
  const lookup = getLookup(match.setNumber);
  if (!lookup) return null;
  const input = buildGradeInput(match.raw, puuid, lookup);
  return input ? gradeGame(input) : null;
}
