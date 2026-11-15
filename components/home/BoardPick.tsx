"use client";

import { CompCard } from "@/components/boards/CompCard";
import type { BoardTile } from "@/lib/boards/filters";

/** Its link is a plain one here: it opens the board on the Boards page instead of in a panel. */
const follow = () => {};

/**
 * One recommended board on the home page: the Boards page's own square tile
 * (components/boards/CompCard, used as it is), linking to that board on the
 * Boards page, where the address opens its details.
 */
export function BoardPick({ record }: { record: BoardTile }) {
  return <CompCard record={record} href={`/boards#${record.cardId}`} onOpen={follow} />;
}
