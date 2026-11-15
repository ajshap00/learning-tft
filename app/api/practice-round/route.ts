import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

/**
 * GET /api/practice-round
 * The cheat sheet's practice round as data: the game-screen moment and the
 * set's units, traits and items it plays with (about 1MB before compression).
 * The home page fetches it only when a visitor presses "Try the practice
 * round", so the page itself stays small. The same for everyone and it reads
 * nothing from the request, so the build prerenders it from the set data
 * (cacheComponents). Made up for practice; it never reads a live game.
 */
export function GET() {
  const lookup = getSetLookup(currentSetNumber());
  const screen = lookup ? toDemoScreen(lookup) : null;
  if (!lookup || !screen) return Response.json({ error: "No set data" }, { status: 404 });
  return Response.json({ screen, kit: toSandboxKit(lookup) });
}
