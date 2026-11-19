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
import { validateIntents, type FormationIntentsFile } from "./intents";
import { validateBoardNotes, type BoardNotesFile } from "./notes";

export type { BoardView, MetaBoardsFile } from "./derive";
export type { ExampleBoard } from "./examples";

export type RecommendedBoards = {
  setNumber: number;
  checkedOn: string;
  /** The patch the saved numbers are from (set-style, "18.6"); the page compares it with the current patch (lib/sets currentPatch). */
  patch: string;
  /** The sites the boards were saved from: kept for the file's record and the page's "more detail" pointer, never as a credit. */
  sources: MetaBoardsFile["sources"];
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

/**
 * data/sets/<set>/formation-intents.json (entered by hand, words only),
 * checked against the saved boards. A file with any problem is not used (every
 * board's formation is then read from its units) and the problems are logged;
 * the tests fail on them.
 */
export function loadFormationIntents(setNumber: number, boards: MetaBoardsFile): { intents: FormationIntentsFile | null; problems: string[] } {
  const file = setFile(setNumber, "formation-intents.json");
  if (!existsSync(file)) return { intents: null, problems: [] };
  const intents = JSON.parse(readFileSync(file, "utf8")) as FormationIntentsFile;
  const problems = validateIntents(intents, new Set(boards.boards.map((b) => b.id)));
  return { intents: problems.length === 0 ? intents : null, problems };
}

/**
 * The owner's board nicknames (data/sets/<set>/meta-boards-owner.json, `boards[id].name`), by board id, for
 * the saved boards only. An id no saved board has, or a name that is blank or already another board's, is left
 * out and listed in `problems` (logged by the page; the tests fail on them). Empty when there is no file.
 */
export function loadNicknames(setNumber: number, boards: MetaBoardsFile): { nicknames: Record<string, string>; problems: string[] } {
  const file = setFile(setNumber, "meta-boards-owner.json");
  if (!existsSync(file)) return { nicknames: {}, problems: [] };
  const rulings = (JSON.parse(readFileSync(file, "utf8")) as { boards?: Record<string, { name?: unknown }> }).boards ?? {};
  const ids = new Set(boards.boards.map((b) => b.id));
  const nicknames: Record<string, string> = {};
  const problems: string[] = [];
  for (const [id, rule] of Object.entries(rulings)) {
    if (rule.name === undefined) continue;
    const name = typeof rule.name === "string" ? rule.name.trim() : "";
    if (!ids.has(id)) problems.push(`${id}: no saved board has this id (nickname "${String(rule.name)}")`);
    else if (!name) problems.push(`${id}: the nickname is blank`);
    else if (Object.values(nicknames).includes(name)) problems.push(`${id}: the nickname "${name}" is already another board's`);
    else nicknames[id] = name;
  }
  return { nicknames, problems };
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
  const formation = loadFormationIntents(setNumber, data);
  if (formation.problems.length > 0) console.error(`formation-intents.json for set ${setNumber} has problems and is not used:\n${formation.problems.join("\n")}`);
  const owner = loadNicknames(setNumber, data);
  if (owner.problems.length > 0) console.error(`meta-boards-owner.json for set ${setNumber} has nicknames that are not used:\n${owner.problems.join("\n")}`);
  const boards = toBoardViews(data, lookup, getCatalog(lookup), rules, notes, levelling.normal, levelling.reroll, formation.intents, owner.nicknames);
  // A board without a team code shows no "Copy team code" button: say which, so the planner codes get fetched (npm run fetch-set-data -- <set> --planner).
  const noCode = boards.filter((b) => b.teamCode === null).map((b) => b.id);
  if (noCode.length > 0) console.error(`Boards for set ${setNumber} with no team code (a unit has no Team Planner code, or over 10 units): ${noCode.join(", ")}`);
  return {
    setNumber,
    checkedOn: data.checkedOn,
    patch: data.patch,
    sources: data.sources,
    boards,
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
