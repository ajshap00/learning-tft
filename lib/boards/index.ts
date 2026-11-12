import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { toBoardViews, type BoardView, type MetaBoardsFile } from "./derive";

export type { BoardView, MetaBoardsFile } from "./derive";

export type RecommendedBoards = {
  setNumber: number;
  checkedOn: string;
  patch: string;
  sources: MetaBoardsFile["sources"];
  boards: BoardView[];
};

/**
 * The Recommended boards page's data: data/sets/<set>/meta-boards.json
 * (saved by hand with `npm run fetch-meta-boards`) turned into views from
 * the set catalogue. Read on the server only; null when the file or the
 * set's files are missing.
 */
export function getRecommendedBoards(setNumber = currentSetNumber()): RecommendedBoards | null {
  const file = path.join(process.cwd(), "data", "sets", String(setNumber), "meta-boards.json");
  const lookup = getSetLookup(setNumber);
  if (!lookup || !existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile;
  return {
    setNumber,
    checkedOn: data.checkedOn,
    patch: data.patch,
    sources: data.sources,
    boards: toBoardViews(data, lookup, getCatalog(lookup), rules),
  };
}
