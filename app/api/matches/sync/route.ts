import { getRiotRegion, RIOT_REGIONS, type RiotRegion } from "@/config/regions";
import { getRiotTester, riotPrivateTestResponse } from "@/lib/access/riot-gate";
import { errorResponse, failureResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaStore } from "@/lib/db/store";
import { ensureGrades } from "@/lib/matches/grades";
import { describeSyncResult } from "@/lib/matches/rows";
import { syncMatches } from "@/lib/matches/sync";
import { getRiotClient } from "@/lib/riot";
import { standardQueueIds } from "@/lib/sets";

/**
 * POST /api/matches/sync
 * Fetches the player's recent match IDs and stores any new games, reusing
 * matches already in the database, then grades any game without a coaching
 * grade. At most once per 2 minutes per player. Private testers only.
 */
export async function POST() {
  const tester = await getRiotTester();
  if (!tester) return riotPrivateTestResponse();
  try {
    const prisma = getPrisma();
    const account = await prisma.riotAccount.findUnique({ where: { userId: tester.id } });
    if (!account) {
      return errorResponse("not-linked", "Link your Riot ID first, then check for games.", 400);
    }

    const region: RiotRegion = (RIOT_REGIONS as readonly string[]).includes(account.region)
      ? (account.region as RiotRegion)
      : getRiotRegion();

    const result = await syncMatches({
      account,
      riot: getRiotClient(region),
      store: createPrismaStore(prisma, region),
      now: new Date(),
      standardQueueIds: standardQueueIds(),
    });
    const summary = describeSyncResult(result);

    if (result.status === "cooldown") {
      return errorResponse("cooldown", summary.message, 429, result.retryAfterSeconds);
    }
    await ensureGrades(prisma, account.userId);
    return Response.json({ result, ...summary });
  } catch (error) {
    return failureResponse(error, "matches/sync");
  }
}
