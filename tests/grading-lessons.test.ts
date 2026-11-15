import { describe, expect, it } from "vitest";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { lessonLink } from "@/lib/lessons";
import { AREA_KEYS, type AreaKey } from "@/lib/rating/types";

/** The lesson that best teaches each graded subject, with its track (docs/rating-spec.md). */
const EXPECTED: Record<AreaKey, string> = {
  gold: "/lessons/quick-start/gold",
  levelling: "/lessons/quick-start/level-or-reroll",
  upgrades: "/lessons/quick-start/shop-and-upgrades",
  items: "/lessons/quick-start/items",
  positioning: "/lessons/next-steps/frontline-or-backline",
  scouting: "/lessons/next-steps/scouting-and-pivoting",
};

describe("each subject's lesson", () => {
  it.each(AREA_KEYS)("%s links to an existing lesson, the intended one, with its track", (key) => {
    const id = AREA_INFO[key].lessonId;
    expect(id).not.toBeNull();
    const link = lessonLink(id!);
    expect(link, `no lesson "${id}"`).toBeDefined();
    expect(link!.href).toBe(EXPECTED[key]);
    expect(link!.title.trim()).not.toBe("");
  });

  it("the near-empty board lesson exists", () => {
    expect(lessonLink(SPARSE_BOARD_LESSON_ID)?.href).toBe("/lessons/quick-start/level-or-reroll");
  });

  it("an unknown id gives no link", () => {
    expect(lessonLink("no-such-lesson")).toBeUndefined();
  });
});
