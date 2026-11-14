import { saveFinalResults } from "@/lib/account/final-quiz";
import { importLearning } from "@/lib/account/learning";
import { parseFinalResultsBody, parseImportBody } from "@/lib/account/parse";
import { badRequestResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaClaimStore, createPrismaFinalQuizStore, createPrismaLearningStore } from "@/lib/db/store";
import { allLessonIds } from "@/lib/lessons";
import { TRACK_IDS } from "@/lib/lessons/types";
import type { FinalResults } from "@/lib/quizzes/final";
import { claimGuest, type ClaimResult } from "@/lib/player/claim";
import { clearGuestCookie, readGuestUserId, saveClaimNote } from "@/lib/player/cookies";
import { getSessionUser } from "@/lib/player/session";

/**
 * POST /api/account/import (signed in)
 * Body: { progress, gradebook, finalResults? } as this browser has them
 * (times stamped; finalResults is left out by a page from before final quizzes).
 *
 * The once-only upload after signing in. First moves this browser's guest
 * Riot ID and games into the account again (the same claim the sign-in
 * event runs; a safety net, harmless twice), then merges the uploaded
 * lessons, quiz answers and final quiz results into the account's and
 * returns the merged copies with the claim's outcome. When the final quiz
 * results cannot be saved, `finalResults` is null and the rest still goes
 * through; the browser then keeps its copy and uploads again next time.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const now = Date.now();
  const body = await readJson(request);
  const device = parseImportBody(body, { lessonIds: allLessonIds(), now });
  if (!device) return badRequestResponse("Send this browser's lesson progress and quiz gradebook.");

  try {
    const prisma = getPrisma();
    let claim: ClaimResult = { outcome: "none" };
    const guestId = await readGuestUserId();
    if (guestId) {
      claim = await claimGuest(createPrismaClaimStore(prisma), { guestId, userId: user.id });
      await clearGuestCookie();
      await saveClaimNote(claim);
    }
    const merged = await importLearning(createPrismaLearningStore(prisma), user.id, device, now);
    let finalResults: FinalResults | null = null;
    try {
      const incoming = parseFinalResultsBody((body as { finalResults?: unknown } | undefined)?.finalResults, now);
      finalResults = await saveFinalResults(createPrismaFinalQuizStore(prisma), user.id, incoming, TRACK_IDS);
    } catch (error) {
      console.error("account/import: final quiz results not saved", error);
    }
    return Response.json({ ...merged, finalResults, claim: { outcome: claim.outcome } });
  } catch (error) {
    return failureResponse(error, "account/import");
  }
}
