import "server-only";

import { getGlossary } from "@/lib/glossary";
import { currentSetNumber, loadSetFile } from "@/lib/sets";
import { existsSync } from "node:fs";
import path from "node:path";
import type { BoardPiece, BoardView } from "./derive";
import type { TextPart } from "./tips";

/**
 * One board's details as the Boards page's panel gets them, loaded when the
 * panel opens (app/(app)/(player)/boards/data/[id]/route.ts) instead of
 * inlined in the page for every board (audit B-17). An allow-list of what
 * the card draws, so internal fields (popularity, the tip checks' inputs,
 * the line signals, where a plan came from) never reach the browser. Glossary
 * links are resolved here (`anchors`), so the card needs no glossary or
 * lesson data in the browser.
 */

type Line = { text: string; parts?: TextPart[] };

export type BoardDetail = {
  id: string;
  name: string;
  /** Its strength tier name (Strong, Playable, Niche): never the numbers behind it. */
  tier: BoardView["strength"];
  difficulty: BoardView["difficulty"];
  pieces: BoardPiece[];
  carry: BoardView["carry"];
  traits: BoardView["traits"];
  steps: { label: BoardView["steps"][number]["label"]; text: string; sentences: Line[] }[];
  when: { play: Line[]; skip: Line[]; decide: Line[] };
  facts: string[];
  factParts: TextPart[][];
  augments: BoardView["augments"];
  /** A one-line note under the positioning board for a layout that breaks the usual rule (./positioning notes), or null. */
  positioningNote: string | null;
  /** Cheat-sheet anchors of the glossary words this board's lines mark, by lower-case term. */
  anchors: Record<string, string>;
};

/** Glossary anchors by every name a word goes by (its term and the names it is also called), lower case. */
let anchorIndex: Map<string, string> | null = null;
function anchorFor(term: string): string | null {
  if (!anchorIndex) {
    anchorIndex = new Map();
    for (const group of getGlossary().groups) {
      for (const entry of group.entries) {
        for (const name of [entry.term, ...entry.alsoCalled]) anchorIndex.set(name.toLowerCase(), entry.anchor);
      }
    }
  }
  return anchorIndex.get(term.toLowerCase()) ?? null;
}

/**
 * data/sets/<set>/positioning-notes.json: one line per item, keyed by item id,
 * shown when a board puts one unit alone in front holding that item (owner,
 * 2026-11-15: the lone Gargoyle tank layouts are intentional). `{unit}` and
 * `{item}` are filled from the set data.
 */
export type PositioningNotesFile = { loneFront: Record<string, string> };

function positioningNotes(setNumber = currentSetNumber()): PositioningNotesFile | null {
  if (!existsSync(path.join(process.cwd(), "data", "sets", String(setNumber), "positioning-notes.json"))) return null;
  return loadSetFile<PositioningNotesFile>("positioning-notes.json", setNumber);
}

/** The note for a board with exactly one unit in the front row that holds an item the notes name; else null. */
export function positioningNote(pieces: readonly BoardPiece[], notes: PositioningNotesFile | null): string | null {
  if (!notes) return null;
  const front = pieces.filter((p) => p.row === 0);
  if (front.length !== 1) return null;
  const item = front[0].items.find((i) => Object.hasOwn(notes.loneFront, i.id));
  if (!item) return null;
  return notes.loneFront[item.id].replaceAll("{unit}", front[0].unit.name).replaceAll("{item}", item.name);
}

const line = (l: Line): Line => (l.parts ? { text: l.text, parts: l.parts } : { text: l.text });

/** A board's details for the panel: only what the card draws. */
export function toBoardDetail(board: BoardView, notes: PositioningNotesFile | null = positioningNotes()): BoardDetail {
  const steps = board.steps.map((s) => ({ label: s.label, text: s.text, sentences: s.sentences.map(line) }));
  const when = { play: board.when.play.map(line), skip: board.when.skip.map(line), decide: board.when.decide.map(line) };
  const anchors: Record<string, string> = {};
  const parts = [...steps.flatMap((s) => s.sentences), ...when.play, ...when.skip, ...when.decide].flatMap((l) => l.parts ?? []).concat(board.factParts.flat());
  for (const part of parts) {
    if (typeof part === "string") continue;
    const anchor = anchorFor(part.term);
    if (anchor) anchors[part.term.toLowerCase()] = anchor;
  }
  return {
    id: board.id,
    name: board.name,
    tier: board.strength,
    difficulty: board.difficulty,
    pieces: board.pieces,
    carry: board.carry,
    traits: board.traits,
    steps,
    when,
    facts: board.facts,
    factParts: board.factParts,
    augments: board.augments,
    positioningNote: positioningNote(board.pieces, notes),
    anchors,
  };
}
