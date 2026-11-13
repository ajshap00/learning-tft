import { importLearning } from "@/lib/account/learning";
import { parseImportBody } from "@/lib/account/parse";
import { badRequestResponse, failureResponse, readJson, signedOutResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaClaimStore, createPrismaLearningStore } from "@/lib/db/store";
import { allLessonIds } from "@/lib/lessons";
import { claimGuest, type ClaimResult } from "@/lib/player/claim";
import { clearGuestCookie, readGuestUserId, saveClaimNote } from "@/lib/player/cookies";
import { getSessionUser } from "@/lib/player/session";

/**
 * POST /api/account/import (signed in)
 * Body: { progress, gradebook } as this browser has them (times stamped).
 *
 * The once-only upload after signing in. First moves this browser's guest
 * Riot ID and games into the account again (the same claim the sign-in
 * event runs; a safety net, harmless twice), then merges the uploaded
 * lessons and quiz answers into the account's and returns the merged copies
 * with the claim's outcome.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return signedOutResponse();
  const now = Date.now();
  const device = parseImportBody(await readJson(request), { lessonIds: allLessonIds(), now });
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
    return Response.json({ ...merged, claim: { outcome: claim.outcome } });
  } catch (error) {
    return failureResponse(error, "account/import");
  }
}
