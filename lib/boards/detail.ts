import "server-only";

import { getGlossary } from "@/lib/glossary";
import { createHash } from "node:crypto";
import { boardsPage, getMetaDatabase } from "./database";
import type { BoardPiece, BoardView } from "./derive";
import { getRecommendedBoards } from "./index";
import { traitAnchor } from "@/lib/search/match";
import { guidedLayout, type GuidedLayout } from "./positioning-text";
import type { AugmentCategory } from "./priority";
import { GLOSSARY_TERMS, type TextPart } from "./tips";
import { TRAIT_TERM_PREFIX } from "./when";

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
type WhenLine = { text: string; lead: TextPart[]; rest: TextPart[] };

export type BoardDetail = {
  id: string;
  name: string;
  /** Its strength tier name (Strong, Playable, Niche): never the numbers behind it. */
  tier: BoardView["strength"];
  difficulty: BoardView["difficulty"];
  pieces: BoardPiece[];
  /** The guided positioning board: each unit's hexes and build step, and the three steps' lines (./positioning-text). */
  guide: GuidedLayout;
  carry: BoardView["carry"];
  traits: BoardView["traits"];
  steps: { label: BoardView["steps"][number]["label"]; text: string; sentences: Line[] }[];
  /** "Play it when" and "Skip it when": each line's bold condition (`lead`) and its tail (`rest`). */
  when: { play: WhenLine[]; skip: WhenLine[] };
  /** "Carousel priority": the top three components, best first, each with its short name. */
  carousel: BoardView["carouselPriority"];
  /** "Augment priority": Items, Combat and Economy, each once, best first. */
  augmentOrder: AugmentCategory[];
  augments: BoardView["augments"];
  /** The code that pastes the board's units into the game's Team Planner, or null (no button then). */
  teamCode: string | null;
  /** Cheat-sheet anchors of the glossary words (and trait names) this board's lines mark, and of the priority rows' labels, by lower-case term. */
  anchors: Record<string, string>;
};

/** Glossary anchors by every name a word goes by (its term and the names it is also called), lower case. */
let anchorIndex: Map<string, string> | null = null;
function anchorFor(term: string): string | null {
  // A trait name links to its own entry in the cheat sheet's Traits section.
  if (term.startsWith(TRAIT_TERM_PREFIX)) return traitAnchor(term.slice(TRAIT_TERM_PREFIX.length));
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

const line = (l: Line): Line => (l.parts ? { text: l.text, parts: l.parts } : { text: l.text });

/** A board's details for the panel: only what the card draws. */
export function toBoardDetail(board: BoardView): BoardDetail {
  const steps = board.steps.map((s) => ({ label: s.label, text: s.text, sentences: s.sentences.map(line) }));
  const whenLine = (l: BoardView["when"]["play"][number]): WhenLine => ({ text: l.text, lead: l.lead, rest: l.rest });
  const when = { play: board.when.play.map(whenLine), skip: board.when.skip.map(whenLine) };
  const anchors: Record<string, string> = {};
  const parts = steps.flatMap((s) => s.sentences).flatMap((l) => l.parts ?? []).concat([...when.play, ...when.skip].flatMap((l) => [...l.lead, ...l.rest]));
  const terms = parts.flatMap((part) => (typeof part === "string" ? [] : [part.term]));
  // The priority rows' labels link "Carousel" and "Augment" too.
  for (const term of [...terms, GLOSSARY_TERMS.carousel, GLOSSARY_TERMS.augment]) {
    const anchor = anchorFor(term);
    if (anchor) anchors[term.toLowerCase()] = anchor;
  }
  return {
    id: board.id,
    name: board.name,
    tier: board.strength,
    difficulty: board.difficulty,
    pieces: board.pieces,
    guide: guidedLayout(board),
    carry: board.carry,
    traits: board.traits,
    steps,
    when,
    carousel: board.carouselPriority,
    augmentOrder: board.augmentPriority,
    augments: board.augments,
    anchors,
    teamCode: board.teamCode,
  };
}

/**
 * Every shown board's details by id, and their version: a short hash of all of them. The page puts the
 * version in each detail address (/boards/data/<version>/<id>), so a browser that cached an older
 * build's details never mixes them with a newer page's code: new details get a new address, and an
 * old page asking for an old version gets a 404 (its panel offers a reload) rather than data in a
 * shape its code no longer reads. Unchanged details keep their address, and their cache, across deploys.
 */
let shownDetails: { version: string; byId: Map<string, BoardDetail> } | null = null;
export function boardDetails(): { version: string; byId: Map<string, BoardDetail> } {
  if (!shownDetails) {
    const data = getRecommendedBoards();
    const db = getMetaDatabase();
    const boards = data && db ? boardsPage(data.boards, db.records).boards : [];
    const byId = new Map(boards.map((b) => [b.id, toBoardDetail(b)]));
    const version = createHash("sha256").update(JSON.stringify([...byId])).digest("hex").slice(0, 12);
    shownDetails = { version, byId };
  }
  return shownDetails;
}
