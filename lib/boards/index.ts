import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import levelling from "@/data/levelling.json";
import rules from "@/data/rules.json";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { notesCatalogue, toBoardViews, type BoardView, type MetaBoardsFile } from "./derive";
import { toExampleBoards, type ExampleBoard } from "./examples";
import { validateBoardNotes, type BoardNotesFile } from "./notes";

export type { BoardView, MetaBoardsFile } from "./derive";
export type { ExampleBoard } from "./examples";

export type RecommendedBoards = {
  setNumber: number;
  checkedOn: string;
  patch: string;
  /**
   * The one patch number the page shows: the hand-entered notes' when there
   * are notes, else the fetched one; when the two use different numbering,
   * the set-style one ("18.6", starting with the set number).
   */
  shownPatch: string;
  /** The sites the boards were saved from: kept for the file's record and the page's "more detail" pointer, never as a credit. */
  sources: MetaBoardsFile["sources"];
  /** Where the hand-entered stage plans come from, or null when there are none. */
  notes: { source: string; patch: string; checkedOn: string } | null;
  boards: BoardView[];
};

const setFile = (setNumber: number, name: string) => path.join(process.cwd(), "data", "sets", String(setNumber), name);

/**
 * data/sets/<set>/board-notes.json, checked against the catalogue and the
 * saved boards. A file with any problem is not used (the page falls back to
 * the guide-only tips) and the problems are logged; the tests fail on them.
 */
export function loadBoardNotes(setNumber: number, lookup: SetLookup, boards: MetaBoardsFile): { notes: BoardNotesFile | null; problems: string[] } {
  const file = setFile(setNumber, "board-notes.json");
  if (!existsSync(file)) return { notes: null, problems: [] };
  const notes = JSON.parse(readFileSync(file, "utf8")) as BoardNotesFile;
  const problems = validateBoardNotes(notes, notesCatalogue(lookup, boards));
  return { notes: problems.length === 0 ? notes : null, problems };
}

/** The one patch number to show (see `RecommendedBoards.shownPatch`). */
export function shownPatch(setNumber: number, fetched: string, notes: string | null): string {
  const setStyle = [notes, fetched].find((p): p is string => !!p && p.startsWith(`${setNumber}.`));
  return setStyle ?? notes ?? fetched;
}

/**
 * The Recommended boards page's data: data/sets/<set>/meta-boards.json
 * (saved by hand with `npm run fetch-meta-boards`) and board-notes.json
 * (entered by hand) turned into views from the set catalogue. Read on the
 * server only; null when the boards file or the set's files are missing.
 */
export function getRecommendedBoards(setNumber = currentSetNumber()): RecommendedBoards | null {
  const file = setFile(setNumber, "meta-boards.json");
  const lookup = getSetLookup(setNumber);
  if (!lookup || !existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile;
  const { notes, problems } = loadBoardNotes(setNumber, lookup, data);
  if (problems.length > 0) console.error(`board-notes.json for set ${setNumber} has problems and is not used:\n${problems.join("\n")}`);
  return {
    setNumber,
    checkedOn: data.checkedOn,
    patch: data.patch,
    shownPatch: shownPatch(setNumber, data.patch, notes?.patch ?? null),
    sources: data.sources,
    notes: notes ? { source: notes.source, patch: notes.patch, checkedOn: notes.checkedOn } : null,
    boards: toBoardViews(data, lookup, getCatalog(lookup), rules, notes, levelling.normal),
  };
}

const examples = new Map<number, ExampleBoard[]>();

/**
 * The saved boards as example boards for teaching (./examples), most popular
 * first, each with the reasons it does not qualify as a general example.
 * Empty when the set has no saved boards. Plain data, safe for client
 * components. Kept per set for the life of the server, like the set files.
 */
export function getExampleBoards(setNumber = currentSetNumber()): ExampleBoard[] {
  const cached = examples.get(setNumber);
  if (cached) return cached;
  const file = setFile(setNumber, "meta-boards.json");
  const lookup = getSetLookup(setNumber);
  const saved = getRecommendedBoards(setNumber);
  if (!lookup || !saved || !existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile;
  const boards = toExampleBoards({
    file: data,
    views: saved.boards,
    lookup,
    catalog: getCatalog(lookup),
    itemsPerUnit: rules.itemsPerUnit,
    levelGuide: levelling.normal,
  });
  examples.set(setNumber, boards);
  return boards;
}
