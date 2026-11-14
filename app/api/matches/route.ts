import { getRiotTester, riotPrivateTestResponse } from "@/lib/access/riot-gate";
import { errorResponse, failureResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { listPlayerGames } from "@/lib/matches/list";
import { getCurrentPlayer } from "@/lib/player/session";

/**
 * GET /api/matches
 * The current player's stored normal and ranked games, newest first, plus a
 * count of games from other modes. Each game carries its coaching grade
 * (letter and number), or null when it could not be graded.
 * Private testers only (lib/access/riot-gate.ts).
 */
export async function GET() {
  if (!(await getRiotTester())) return riotPrivateTestResponse();
  try {
    const player = await getCurrentPlayer();
    if (!player?.riotAccount) {
      return errorResponse("not-linked", "Link your Riot ID first, then check for games.", 400);
    }
    const { gameName, tagLine, lastSyncAt } = player.riotAccount;
    const games = await listPlayerGames(getPrisma(), player.userId);
    return Response.json({
      account: { gameName, tagLine },
      lastSyncAt: lastSyncAt?.toISOString() ?? null,
      ...games,
    });
  } catch (error) {
    return failureResponse(error, "matches");
  }
}
