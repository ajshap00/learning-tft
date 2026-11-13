import { failureResponse, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLearningStore } from "@/lib/db/store";
import { getSessionUser } from "@/lib/player/session";

/**
 * GET /api/lessons (signed in)
 * The account's lesson progress, in the browser's shape
 * (`{ version: 1, completed: { [lessonId]: { firstTryCorrect, at } } }`).
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  try {
    const progress = await createPrismaLearningStore(getPrisma()).transaction((tx) => tx.getProgress(user.id));
    return Response.json({ progress });
  } catch (error) {
    return failureResponse(error, "lessons");
  }
}
