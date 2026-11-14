import { getRiotTester, riotPrivateTestResponse } from "@/lib/access/riot-gate";
import { errorResponse, failureResponse } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { getLobbyPeek } from "@/lib/matches/detail";
import { getCurrentPlayer } from "@/lib/player/session";

/** Riot match IDs look like NA1_5412345678. Anything else is not looked up. */
const MATCH_ID = /^[A-Z0-9]{2,5}_\d{1,15}$/;

/**
 * GET /api/matches/[id]/lobby
 * The games list's lobby peek for one of the current player's own games:
 * every player's place, name ("Player N" when Riot's record has none) and
 * first few units. Read from the stored match only; no Riot call. Someone
 * else's game, or an unknown ID, is a 404.
 * Private testers only (lib/access/riot-gate.ts).
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/matches/[id]/lobby">) {
  if (!(await getRiotTester())) return riotPrivateTestResponse();
  try {
    const { id } = await ctx.params;
    const player = await getCurrentPlayer();
    if (!player?.riotAccount) {
      return errorResponse("not-linked", "Link your Riot ID first, then check for games.", 400);
    }
    const lobby = MATCH_ID.test(id)
      ? await getLobbyPeek(getPrisma(), player.userId, id, player.riotAccount.puuid)
      : null;
    if (!lobby) return errorResponse("not-found", "We couldn't find that game in your games.", 404);
    return Response.json({ lobby });
  } catch (error) {
    return failureResponse(error, "matches/[id]/lobby");
  }
}
