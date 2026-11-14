import "server-only";

import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { lessonBoards } from "@/lib/boards/derive";
import { TRACK_IDS, getLessons, getTrack, type Lesson, type TrackId } from "@/lib/lessons";
import { getQuizKit } from "@/lib/quizzes/load";
import { allLevelOrRoll } from "@/lib/quizzes/makers";
import type { QuizQuestion } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type UnitView } from "@/lib/sets/catalog";

/**
 * The real content the landing page previews, read from the same sources as
 * the pages it points to. Everything is trimmed to what the previews draw,
 * so the page's server payload stays small.
 */

export type PreviewTrack = { id: TrackId; level: string; levelLine: string; count: number };
/** One real quiz moment, trimmed to what its picture draws. */
export type QuizMoment = Pick<QuizQuestion, "subject" | "prompt" | "context" | "options" | "correctOptionId" | "explanation"> & {
  facts: { label: string; value: string }[];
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
  /** The first authored "level or roll" quiz moment, placeholders filled, as the quizzes show it. */
  quizMoment: QuizMoment | null;
};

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

  // Good first boards first, then the most played: the same pick as the boards lesson.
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
  const question = kit ? allLevelOrRoll(kit)[0] : undefined;
  const quizMoment: QuizMoment | null =
    question && question.picture.type === "facts"
      ? {
          subject: question.subject,
          prompt: question.prompt,
          context: question.context,
          options: question.options.map(({ id, text }) => ({ id, text })),
          correctOptionId: question.correctOptionId,
          explanation: question.explanation,
          facts: question.picture.facts,
        }
      : null;

  return { firstLesson, tracks, board, recipe, byCost, quizMoment };
}
