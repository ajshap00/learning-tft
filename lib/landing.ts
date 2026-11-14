import "server-only";

import { getRecommendedBoards, type BoardView } from "@/lib/boards";
import { lessonBoards } from "@/lib/boards/derive";
import { TRACK_IDS, getLessons, getTrack, type Lesson, type TrackId } from "@/lib/lessons";
import type { LessonIconName } from "@/lib/lessons/types";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type ItemView, type UnitView } from "@/lib/sets/catalog";

/**
 * The real content the landing page previews, read from the same sources as
 * the pages it points to. Everything is trimmed to what the previews draw,
 * so the page's server payload stays small.
 */

export type PreviewUnit = Pick<UnitView, "name" | "cost" | "portraitUrl" | "splashUrl">;
export type PreviewTrack = { id: TrackId; level: string; needs?: string; title: string; description: string; count: number; icons: LessonIconName[] };
export type PreviewBoard = {
  id: string;
  name: string;
  level: number;
  carry: PreviewUnit;
  carryItems: Pick<ItemView, "id" | "name" | "imageUrl">[];
  units: PreviewUnit[];
};
export type BoardPicture = { row: number; col: number; marked?: boolean; unit: UnitView & { stars?: number; items?: ItemView[] } }[];

export type LandingPreview = {
  firstLesson: Lesson;
  tracks: PreviewTrack[];
  /** The board on the practice picture: a full catalogue unit per piece (for its card), the carry marked. */
  board: BoardPicture | null;
  boards: PreviewBoard[];
  /** One item from the cheat sheet's recipes, with its two parts. */
  recipe: { item: ItemView; parts: [ItemView, ItemView] } | null;
  /** One unit per cost, cheapest first, for the "units by cost" strip. */
  byCost: UnitView[];
};

const face = (u: UnitView): PreviewUnit => ({ name: u.name, cost: u.cost, portraitUrl: u.portraitUrl, splashUrl: u.splashUrl });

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
    const track = getTrack(id);
    const lessons = getLessons(id);
    return {
      id,
      level: track.level,
      ...(track.needs ? { needs: track.needs } : {}),
      title: track.title,
      description: track.description,
      count: lessons.length,
      icons: lessons.map((l) => l.icon),
    };
  });

  // Good first boards first, then the most played: the same pick as the boards lesson.
  const ranked = lessonBoards((getRecommendedBoards()?.boards ?? []).filter((b) => !isVariant(b)), 3);
  const top = ranked[0];
  const board: BoardPicture | null = top
    ? top.pieces.map((p) => ({
        row: p.row,
        col: p.col,
        marked: p.unit.id === top.carry.unit.id,
        unit: { ...cardUnit(p.unit), stars: p.stars, items: p.items },
      }))
    : null;
  const boards = ranked.map((b) => ({
    id: b.id,
    name: b.name,
    level: b.level,
    carry: face(b.carry.unit),
    carryItems: b.carry.items.slice(0, 3).map((i) => ({ id: i.id, name: i.name, imageUrl: i.imageUrl })),
    units: b.pieces.filter((p) => p.unit.id !== b.carry.unit.id).map((p) => face(p.unit)),
  }));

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

  return { firstLesson, tracks, board, boards, recipe, byCost };
}
