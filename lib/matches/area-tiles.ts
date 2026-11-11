import { LOBBY_SIZE } from "@/config/rating";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { ordinal } from "@/lib/format";
import { getLesson } from "@/lib/lessons";
import { areaFactLine, notEnoughDataLine } from "@/lib/rating/describe";
import type { AreaKey, AreaResult, GradeLetter } from "@/lib/rating/types";

/** One area tile, with everything already worded on the server. */
export type AreaTileData = {
  area: AreaKey;
  name: string;
  letter: GradeLetter | null;
  /** Word label for the letter ("Strong"), or "Not enough data". */
  label: string;
  /** Short line on the tile: "67 of 100", "2nd of 8", "Not enough data". */
  short: string;
  /** The number behind it, or why there was not enough data. */
  fact: string;
  measures: string;
  lesson: { href: string; title: string } | null;
  focus: boolean;
};

/** Scores shown as whole numbers, rounded down so they never look higher than the letter. */
function wholeScore(score: number): number {
  return Math.floor(score);
}

/** Words every tile of the game's board on the server, in the fixed area order. */
export function toAreaTiles(areas: AreaResult[], focusArea: AreaKey | null): AreaTileData[] {
  const missing = areas.filter((a) => a.status !== "graded").length;
  return areas.map((area) => {
    const info = AREA_INFO[area.area];
    const lesson = info.lessonId && area.area !== "result" ? getLesson("quick-start", info.lessonId) : undefined;
    const common = {
      area: area.area,
      name: info.name,
      measures: info.measures,
      lesson: lesson ? { href: `/lessons/quick-start/${lesson.id}`, title: lesson.title } : null,
      focus: area.area === focusArea,
    };
    if (area.status !== "graded") {
      return {
        ...common,
        letter: null,
        label: "Not enough data",
        short: "Not enough data",
        fact: notEnoughDataLine(area.reason, missing),
      };
    }
    return {
      ...common,
      letter: area.letter,
      label: LETTER_LABELS[area.letter],
      short:
        area.area === "result"
          ? `${ordinal(area.facts.placement)} of ${LOBBY_SIZE}`
          : `${wholeScore(area.score)} of 100`,
      fact: areaFactLine(area),
    };
  });
}
