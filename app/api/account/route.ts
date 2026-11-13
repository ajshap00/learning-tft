import { badRequestResponse, failureResponse, readJson } from "@/lib/api/respond";
import { getPrisma } from "@/lib/db/prisma";
import { createPrismaClaimStore } from "@/lib/db/store";
import { clearClaimNote, clearGuestCookie, clearSessionCookies } from "@/lib/player/cookies";
import { deletePlayer } from "@/lib/player/delete";
import { getCurrentPlayer } from "@/lib/player/session";

/**
 * DELETE /api/account (signed in, or a guest)
 * Body: { confirm: "delete" }, the word typed on Settings.
 * Deletes the current player and everything tied to them, then the shared
 * cleanup (lib/player/delete.ts), and clears the sign-in and guest cookies.
 * The browser then clears its own lesson and quiz copies.
 */
export async function DELETE(request: Request) {
  const body = (await readJson(request)) as { confirm?: unknown } | undefined;
  if (body?.confirm !== "delete") return badRequestResponse('Type "delete" to confirm.');
  try {
    const player = await getCurrentPlayer();
    const result = player ? await deletePlayer(createPrismaClaimStore(getPrisma()), player.userId) : { deleted: false };
    await clearSessionCookies();
    await clearGuestCookie();
    await clearClaimNote();
    return Response.json(result);
  } catch (error) {
    return failureResponse(error, "account/delete");
  }
}
