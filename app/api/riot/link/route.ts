import { getRiotPlatform, getRiotRegion } from "@/config/regions";
import { getRiotTester, riotPrivateTestResponse } from "@/lib/access/riot-gate";
import { errorResponse, failureResponse, readJson } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaLinkStore } from "@/lib/db/store";
import { saveRiotLink } from "@/lib/player/link";
import { getRiotClient } from "@/lib/riot";
import { parseRiotId } from "@/lib/riot/riotId";

/**
 * POST /api/riot/link
 * Body: { riotId: "name#tag", action: "lookup" | "save" }
 *
 * "lookup" asks Riot whether the ID exists and returns the account's exact
 * name and tag so the player can confirm it. "save" looks it up again and
 * links it to the signed-in user. Private testers only (lib/access/riot-gate.ts):
 * anyone else gets a 403 before Riot is asked, so guests no longer link.
 * The PUUID never leaves the server.
 */
export async function POST(request: Request) {
  const tester = await getRiotTester();
  if (!tester) return riotPrivateTestResponse();

  const body = (await readJson(request)) as { riotId?: unknown; action?: unknown } | undefined;
  if (!body || typeof body.riotId !== "string" || (body.action !== "lookup" && body.action !== "save")) {
    return errorResponse("bad-request", "Send a Riot ID and whether to look it up or save it.", 400);
  }

  const parsed = parseRiotId(body.riotId);
  if (!parsed.ok) return errorResponse("invalid-riot-id", parsed.message, 400);

  try {
    const region = getRiotRegion();
    const account = await getRiotClient(region).getAccountByRiotId(parsed.gameName, parsed.tagLine);
    const found = { gameName: account.gameName, tagLine: account.tagLine };

    if (body.action === "lookup") return Response.json({ account: found });

    const { replaced } = await saveRiotLink(createPrismaLinkStore(getPrisma()), tester.id, account, {
      platform: getRiotPlatform(),
      region,
    });
    return Response.json({ account: found, replaced });
  } catch (error) {
    return failureResponse(error, "riot/link");
  }
}
