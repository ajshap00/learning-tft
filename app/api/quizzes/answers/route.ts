import { addQuizAnswer } from "@/lib/account/learning";
import { parseAnswerBody } from "@/lib/account/parse";
import { badRequestResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLearningStore } from "@/lib/db/store";
import { getSessionUser } from "@/lib/player/session";

/**
 * GET /api/quizzes/answers (signed in)
 * The account's quiz gradebook, in the browser's shape (version 2).
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  try {
    const gradebook = await createPrismaLearningStore(getPrisma()).transaction((tx) => tx.getGradebook(user.id));
    return Response.json({ gradebook });
  } catch (error) {
    return failureResponse(error, "quizzes/answers");
  }
}

/**
 * POST /api/quizzes/answers (signed in)
 * Body: { subject, correct, at }. Adds one answer and keeps that subject's
 * last 20; the same answer sent twice is stored once.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const now = Date.now();
  const parsed = parseAnswerBody(await readJson(request), now);
  if (!parsed) return badRequestResponse("Send the quiz subject, whether the answer was right, and when.");
  try {
    const gradebook = await addQuizAnswer(createPrismaLearningStore(getPrisma()), user.id, parsed.subject, parsed.answer, now);
    return Response.json({ gradebook });
  } catch (error) {
    return failureResponse(error, "quizzes/answers");
  }
}
