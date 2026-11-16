import "server-only";

import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { lessonBoards } from "@/lib/boards/derive";
import type { BoardTile } from "@/lib/boards/filters";
import { seededRng } from "@/lib/game/sandbox";
import { TRACK_IDS, getLessons, getTrack, type Lesson, type TrackId } from "@/lib/lessons";
import { getQuizKit } from "@/lib/quizzes/load";
import { makeCarryItem } from "@/lib/quizzes/makers";
import type { QuizQuestion } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { roleName } from "@/lib/sets/roles";

/**
 * The real content the landing page previews, read from the same sources as
 * the pages it points to. Everything is trimmed to what the previews draw,
 * so the page's server payload stays small.
 */

export type PreviewTrack = { id: TrackId; level: string; levelLine: string; count: number };
/** One real quiz question with item pictures, trimmed to what the hero's card draws: the carry's face and role, items as answers. */
export type HeroQuestion = Pick<QuizQuestion, "subject" | "prompt" | "options" | "correctOptionId" | "explanation" | "optionNotes" | "takeaway"> & {
  carry: Pick<UnitView, "name" | "cost" | "portraitUrl" | "splashUrl"> & { role: string };
};
export type BoardPicture = { row: number; col: number; marked?: boolean; unit: UnitView & { stars?: number; items?: ItemView[] } }[];

export type LandingPreview = {
  firstLesson: Lesson;
  tracks: PreviewTrack[];
  /** The board on the practice picture: a full catalogue unit per piece (for its card), the carry marked. */
  board: BoardPicture | null;
  /** One item from the cheat sheet's recipes, with its two parts. */
  recipe: { item: ItemView; parts: [ItemView, ItemView] } | null;
  /** One unit per cost, cheapest first, for the "units by cost" strip. */
  byCost: UnitView[];
  /** A real "which item belongs on your carry?" question (the carry-item quiz), the same every build. */
  question: HeroQuestion | null;
  /** A few recommended boards that differ in play style and difficulty (never picked or labelled by strength). */
  boardPicks: BoardTile[];
};

/** How many boards the home page shows. */
const BOARD_PICKS = 4;
/**
 * The seed for the hero's question, so every build asks the same one. 51 picks a
 * clear-cut one a newcomer can reason out from the role: a well-known Magic
 * Caster with one ability power item among an attack item, a tank item and a
 * mostly-toughness item (checked blind 2026-11-16). Its explanation and notes
 * do not lean on the board the quiz shows, which the hero leaves out.
 */
const QUESTION_SEED = 51;

/** A unit for a picture with a card: the catalogue view without its long extras (item suggestions, other forms). */
const cardUnit = (u: UnitView): UnitView => ({ ...u, recommendedItems: undefined, forms: undefined });

/** A board saved as a variant of another repeats its main board, so the preview skips it (the field is new and optional). */
const isVariant = (b: BoardView) => {
  const extra = b as BoardView & { variantOf?: unknown };
  return Boolean(extra.variantOf);
};

export function getLandingPreview(): LandingPreview {
  const firstLesson = getLessons("quick-start")[0];
  const tracks = TRACK_IDS.map((id) => {
    const { level, levelLine } = getTrack(id);
    return { id, level, levelLine, count: getLessons(id).length };
  });

  // The most played board: the same pick as the boards lesson (internal only, owner 2026-11-15: the page never says so).
  const [top] = lessonBoards((getRecommendedBoards()?.boards ?? []).filter((b) => !isVariant(b)), 1);
  const board: BoardPicture | null = top
    ? top.pieces.map((p) => ({
        row: p.row,
        col: p.col,
        marked: p.unit.id === top.carry.unit.id,
        unit: { ...cardUnit(p.unit), stars: p.stars, items: p.items },
      }))
    : null;

  const lookup = getSetLookup(currentSetNumber());
  const catalog = lookup ? getCatalog(lookup) : null;
  // The first recipe in the cheat sheet's order whose item and both parts have pictures.
  const part = (id: string) => catalog?.components.find((c) => c.id === id && c.imageUrl);
  const recipe =
    catalog?.recipes.flatMap((item) => {
      const [a, b] = (item.recipe ?? []).map((r) => part(r.id));
      return item.imageUrl && a && b ? [{ item, parts: [a, b] as [ItemView, ItemView] }] : [];
    })[0] ?? null;
  const byCost = [1, 2, 3, 4, 5].flatMap((cost) => {
    const unit = catalog?.units.find((u) => u.cost === cost && u.portraitUrl && u.traits.length > 0);
    return unit ? [cardUnit(unit)] : [];
  });

  const kit = getQuizKit();
  const made = kit ? makeCarryItem(kit, seededRng(QUESTION_SEED)) : null;
  const carry = made?.picture?.type === "board" ? made.picture.focus?.unit : undefined;
  const role = carry?.role ? roleName(carry.role) : null;
  const question: HeroQuestion | null =
    made && carry && role
      ? {
          subject: made.subject,
          // The quiz's own prompt points at the board picture; the hero shows the carry alone, so it says the same without it.
          prompt: `Your carry, ${carry.name}, is ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}. Which item belongs on it?`,
          options: made.options.map(({ id, text, item }) => ({ id, text, item: item && lightItem(item) })),
          correctOptionId: made.correctOptionId,
          explanation: made.explanation,
          optionNotes: made.optionNotes,
          takeaway: made.takeaway,
          carry: { name: carry.name, cost: carry.cost, portraitUrl: carry.portraitUrl, splashUrl: carry.splashUrl, role },
        }
      : null;

  return { firstLesson, tracks, board, recipe, byCost, question, boardPicks: pickBoards() };
}

/** An item for the hero's client card: what its picture and card show, without the "best on" list. */
const lightItem = (item: ItemView): ItemView => ({ ...item, bestOn: undefined });

/**
 * A small, varied set of recommended boards for the home page: each a different
 * play style, the difficulties spread (an easy one first when there is one).
 * Variety decides the pick, never strength: the tier is not shown, and Niche
 * boards are used only when the others run out of styles. Owner, 2026-11-15:
 * board data stays internal, so nothing here is ranked or counted on the page.
 */
function pickBoards(): BoardTile[] {
  const boards = getRecommendedBoards()?.boards ?? [];
  const records = getMetaDatabase()?.records ?? [];
  if (boards.length === 0 || records.length === 0) return [];
  const { tiles } = boardsPage(boards, records);
  const pool = [...tiles.filter((t) => t.tier !== "niche"), ...tiles.filter((t) => t.tier === "niche")].filter((t) => t.cardId);
  const picks: BoardTile[] = [];
  const styles = new Set<string>();
  const take = (t: BoardTile) => {
    picks.push(t);
    styles.add(t.style.id);
  };
  // One board per difficulty first, each in a new style; then any new style; then anything left.
  for (const difficulty of ["EASY", "MEDIUM", "HARD"] as const) {
    const t = pool.find((x) => x.difficulty === difficulty && !styles.has(x.style.id) && !picks.includes(x));
    if (t && picks.length < BOARD_PICKS) take(t);
  }
  for (const t of pool) if (picks.length < BOARD_PICKS && !styles.has(t.style.id) && !picks.includes(t)) take(t);
  for (const t of pool) if (picks.length < BOARD_PICKS && !picks.includes(t)) take(t);
  // The tile is a client component: send only what it draws.
  return picks.map((t) => ({ ...t, flex: [], traits: [], search: "" }));
}
