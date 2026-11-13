import { forgetLessonProgress } from "@/lib/account/learning";
import { parseForgetBody } from "@/lib/account/parse";
import { badRequestResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLearningStore } from "@/lib/db/store";
import { allLessonIds } from "@/lib/lessons";
import { getSessionUser } from "@/lib/player/session";

/**
 * DELETE /api/lessons/progress (signed in)
 * Body: { lessonIds }. "Start again" for a track: forgets those lessons on
 * the account first, so no other device brings them back.
 */
export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const lessonIds = parseForgetBody(await readJson(request), allLessonIds());
  if (!lessonIds) return badRequestResponse("Send the lessons to start again.");
  try {
    await forgetLessonProgress(createPrismaLearningStore(getPrisma()), user.id, lessonIds);
    return Response.json({ forgotten: lessonIds });
  } catch (error) {
    return failureResponse(error, "lessons/progress");
  }
}
