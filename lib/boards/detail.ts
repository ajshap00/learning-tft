import "server-only";

import { getGlossary } from "@/lib/glossary";
import { createHash } from "node:crypto";
import { boardsPage, getMetaDatabase } from "./database";
import type { BoardPiece, BoardView } from "./derive";
import { getExampleBoards, getRecommendedBoards } from "./index";
import { traitAnchor } from "@/lib/search/match";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type Catalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import type { ExampleBoard } from "./example-steps";
import type { Hex } from "./positioning";
import { guidedLayout, type GuidedLayout } from "./positioning-text";
import { stageBoards, type StageId } from "./stage-boards";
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

/** A unit on a stage board: `ref` is its index in the board's `pieces` units, then in `stageUnits`. */
export type StageDetailUnit = {
  ref: number;
  stars: number;
  /** Item ids (left out when none): the item views are the pieces' items, then `stageItems`. */
  items?: string[];
  hex: Hex;
  /** On the board here and not in the stage before (left out otherwise). */
  isNew?: true;
  role?: "carry" | "tank";
};
/** A switched-on trait on a stage board: its id and count; name, picture and steps come from the board's `traits`, then `stageTraits`. */
export type StageTrait = Pick<DemoTrait, "id" | "tier" | "count">;
/** A trait an opener switches on that the finished board does not carry: what its chip needs. */
export type StageTraitView = Pick<DemoTrait, "id" | "name" | "iconUrl" | "breakpoints" | "tiers">;
/** An opener unit the final board does not keep: only what its picture needs (its traits are counted on the server, in `traitsOn`). */
export type StageUnitFace = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl">;
/** One stage board (lib/boards/stage-boards) as the panel draws it. */
export type StageDetail = {
  stage: StageId;
  level: number;
  roundLabel: string;
  sentence: string;
  units: StageDetailUnit[];
  traitsOn: StageTrait[];
};
type WhenLine = { text: string; lead: TextPart[]; rest: TextPart[] };

export type BoardDetail = {
  id: string;
  name: string;
  /** The rule name (top traits and carry) when an owner nickname is the shown `name`, for a quiet line under the title; else null. */
  plainName: string | null;
  /** Its strength tier name (Strong, Playable, Niche): never the numbers behind it. */
  tier: BoardView["strength"];
  difficulty: BoardView["difficulty"];
  pieces: BoardPiece[];
  /** The positioning board: each unit's hex and role (./positioning-text). */
  guide: GuidedLayout;
  /** Early, Mid and Late example boards (./stage-boards), or null when the board has no stage walk to follow. */
  stages: StageDetail[] | null;
  /** Units the stage boards use that the final board does not (opener units sold later). */
  stageUnits: StageUnitFace[];
  /** Items the stage boards hand out that no unit of the final board holds. */
  stageItems: ItemView[];
  /** Traits the stage boards switch on that the finished board's `traits` list does not have. */
  stageTraits: StageTraitView[];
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

/** A board's stage boards, compact: units by reference to the board's pieces (and the extra opener units), so no unit is sent twice. */
function stageDetails(board: BoardView, example: ExampleBoard | undefined, catalog: Catalog | undefined): Pick<BoardDetail, "stages" | "stageUnits" | "stageItems" | "stageTraits"> {
  const stages = example && catalog ? stageBoards({ view: board, example, catalog }) : null;
  if (!stages) return { stages: null, stageUnits: [], stageItems: [], stageTraits: [] };
  const stageTraits: StageTraitView[] = [];
  const stageUnits: StageUnitFace[] = [];
  const stageItems: ItemView[] = [];
  const itemRef = (item: ItemView) => {
    if (!board.pieces.some((p) => p.items.some((i) => i.id === item.id)) && !stageItems.some((i) => i.id === item.id)) stageItems.push(item);
    return item.id;
  };
  const refOf = (unit: UnitView) => {
    const piece = board.pieces.findIndex((p) => p.unit.id === unit.id);
    if (piece >= 0) return piece;
    let extra = stageUnits.findIndex((u) => u.id === unit.id);
    if (extra < 0) extra = stageUnits.push({ id: unit.id, name: unit.name, cost: unit.cost, portraitUrl: unit.portraitUrl, splashUrl: unit.splashUrl }) - 1;
    return board.pieces.length + extra;
  };
  const trait = ({ id, name, iconUrl, tier, count, breakpoints, tiers }: DemoTrait): StageTrait => {
    if (!board.traits.some((t) => t.id === id) && !stageTraits.some((t) => t.id === id)) stageTraits.push({ id, name, iconUrl, breakpoints, ...(tiers ? { tiers } : {}) });
    return { id, tier, count };
  };
  return {
    stages: stages.map((s) => ({
      stage: s.stage,
      level: s.level,
      roundLabel: s.roundLabel,
      sentence: s.sentence,
      units: s.units.map((u) => ({
        ref: refOf(u.unit),
        stars: u.stars,
        hex: u.hex,
        ...(u.items.length > 0 ? { items: u.items.map(itemRef) } : {}),
        ...(u.isNew ? { isNew: true as const } : {}),
        ...(u.role ? { role: u.role } : {}),
      })),
      traitsOn: s.traitsOn.map(trait),
    })),
    stageUnits,
    stageItems,
    stageTraits,
  };
}

/** A board's details for the panel: only what the card draws. The example board and catalogue give its stage boards (none without them). */
export function toBoardDetail(board: BoardView, example?: ExampleBoard, catalog?: Catalog): BoardDetail {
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
    plainName: board.plainName !== board.name ? board.plainName : null,
    tier: board.strength,
    difficulty: board.difficulty,
    pieces: board.pieces,
    guide: guidedLayout(board),
    ...stageDetails(board, example, catalog),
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
    const examples = new Map(getExampleBoards().map((e) => [e.id, e]));
    const lookup = getSetLookup(currentSetNumber());
    const catalog = lookup ? getCatalog(lookup) : undefined;
    const byId = new Map(boards.map((b) => [b.id, toBoardDetail(b, examples.get(b.id), catalog)]));
    const version = createHash("sha256").update(JSON.stringify([...byId])).digest("hex").slice(0, 12);
    shownDetails = { version, byId };
  }
  return shownDetails;
}
