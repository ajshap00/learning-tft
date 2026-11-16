import { boardDetails } from "@/lib/boards/detail";

/**
 * One board's details for the Boards page's panel (/boards/data/<version>/<board id>), fetched when
 * the panel opens so the page itself carries only the tiles (audit B-17). The version is a hash of
 * every shown board's details (lib/boards/detail `boardDetails`), so an address never serves two
 * shapes of data across deploys. Static: every shown board is written once at build time, like the
 * page (no request data is read, so the build prerenders it); an unknown id or an old version is a 404.
 */

export function generateStaticParams() {
  const { version, byId } = boardDetails();
  return [...byId.keys()].map((id) => ({ version, id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ version: string; id: string }> }) {
  const { version, id } = await params;
  const shown = boardDetails();
  const detail = version === shown.version ? shown.byId.get(id) : undefined;
  if (!detail) return new Response("Not found", { status: 404 });
  return Response.json(detail);
}
