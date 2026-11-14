import { getFinalResults, saveFinalResults } from "@/lib/account/final-quiz";
import { parseFinalResultBody } from "@/lib/account/parse";
import { badRequestResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaFinalQuizStore } from "@/lib/db/store";
import { TRACK_IDS } from "@/lib/lessons/types";
import { getSessionUser } from "@/lib/player/session";

/**
 * GET /api/quizzes/final (signed in)
 * The account's final quiz results, per track, newest first:
 * `{ results: { [trackId]: [{ right, total, at }] } }`.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  try {
    const results = await getFinalResults(createPrismaFinalQuizStore(getPrisma()), user.id, TRACK_IDS);
    return Response.json({ results });
  } catch (error) {
    return failureResponse(error, "quizzes/final");
  }
}

/**
 * POST /api/quizzes/final (signed in)
 * Body: { trackId, right, total, at }. Adds one finished final quiz (total
 * must be the track's configured question count), keeps the newest 10 per
 * track plus the best; the same result sent twice is stored once.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const parsed = parseFinalResultBody(await readJson(request), Date.now());
  if (!parsed) return badRequestResponse("Send the track, how many answers were right of the quiz's questions, and when.");
  try {
    const results = await saveFinalResults(createPrismaFinalQuizStore(getPrisma()), user.id, [parsed], TRACK_IDS);
    return Response.json({ results });
  } catch (error) {
    return failureResponse(error, "quizzes/final");
  }
}
