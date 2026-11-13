import { completeLesson } from "@/lib/account/learning";
import { parseCompleteBody } from "@/lib/account/parse";
import { badRequestResponse, errorResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLearningStore } from "@/lib/db/store";
import { allLessonIds } from "@/lib/lessons";
import { getSessionUser } from "@/lib/player/session";

/**
 * POST /api/lessons/[id]/complete (signed in)
 * Body: { firstTryCorrect, at }. Records a finished lesson; the first result
 * counts, so a lesson already done keeps its result.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/lessons/[id]/complete">) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const { id } = await ctx.params;
  if (!allLessonIds().has(id)) return errorResponse("not-found", "There is no lesson with that ID.", 404);
  const result = parseCompleteBody(await readJson(request), Date.now());
  if (!result) return badRequestResponse("Send whether the first answer was right, and when.");
  try {
    const saved = await completeLesson(createPrismaLearningStore(getPrisma()), user.id, id, result);
    return Response.json({ lessonId: id, result: saved });
  } catch (error) {
    return failureResponse(error, "lessons/complete");
  }
}
