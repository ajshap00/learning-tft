import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { toBoardDetail } from "@/lib/boards/detail";

/**
 * One board's details for the Boards page's panel (/boards/data/<board id>),
 * fetched when the panel opens so the page itself carries only the tiles
 * (audit B-17). Static: every shown board is written once at build time,
 * like the page (no request data is read, so the build prerenders it); an
 * unknown id is a 404.
 */

let shown: ReturnType<typeof boardsPage>["boards"] | null = null;
function shownBoards() {
  if (!shown) {
    const data = getRecommendedBoards();
    const db = getMetaDatabase();
    shown = data && db ? boardsPage(data.boards, db.records).boards : [];
  }
  return shown;
}

export function generateStaticParams() {
  return shownBoards().map((board) => ({ id: board.id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const board = shownBoards().find((b) => b.id === id);
  if (!board) return new Response("Not found", { status: 404 });
  return Response.json(toBoardDetail(board));
}
