import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANE_LOOKS } from "@/components/hub/looks";
import { LETTER_FILL, LETTER_INK, LETTER_TINT, S_STAR_INK, UNGRADED_FILL } from "@/components/paper/grades";
import { AREA_INFO, REPORT_COMMENTS, REPORT_TIPS } from "@/content/grading";
import { lessonLink } from "@/lib/lessons";
import { isInnerAnchor, maskEmail, tabForHash } from "@/lib/player/profile-view";
import type { GradeLetter } from "@/lib/rating/types";

const GRADE_LETTERS: GradeLetter[] = ["S", "A", "B", "C", "D"];

describe("Profile tabs from the URL hash", () => {
  it("opens the tab the hash names, for a tester", () => {
    expect(tabForHash("#games", true)).toBe("games");
    expect(tabForHash("#learning", true)).toBe("learning");
    expect(tabForHash("", true)).toBe("learning");
    expect(tabForHash("#something-else", true)).toBe("learning");
  });

  it("maps the older anchors into their tab, so existing links still land", () => {
    expect(tabForHash("#learning-report", true)).toBe("learning");
    for (const anchor of ["#report-heading", "#games-heading", "#coaching-heading"]) expect(tabForHash(anchor, true)).toBe("games");
    expect(isInnerAnchor("#report-heading")).toBe(true);
    expect(isInnerAnchor("#games")).toBe(false);
    expect(isInnerAnchor("#learning")).toBe(false);
  });

  it("always opens Learning for someone who is not an invited tester", () => {
    for (const hash of ["#games", "#report-heading", "#games-heading", "#coaching-heading", "#learning"]) {
      expect(tabForHash(hash, false)).toBe("learning");
    }
  });
});

describe("maskEmail", () => {
  it("keeps the first three characters and the domain", () => {
    expect(maskEmail("ajshapiro@gmail.com")).toBe("ajs•••@gmail.com");
    expect(maskEmail("ab@x.io")).toBe("a•••@x.io");
    expect(maskEmail("not-an-email")).toBe("•••");
  });
});

/** Relative luminance and WCAG contrast of two #rrggbb colours. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync("app/globals.css", "utf8");
const token = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`no --color-${name} in globals.css`);
  return m[1].toLowerCase();
};

describe("grade colours", () => {
  it("are defined once as grade tokens, and every grade class uses them", () => {
    for (const letter of GRADE_LETTERS) {
      const key = letter.toLowerCase();
      expect(LETTER_INK[letter]).toBe(`text-grade-${key}`);
      expect(LETTER_FILL[letter]).toBe(`bg-grade-${key}`);
      expect(LETTER_TINT[letter]).toBe(`bg-grade-${key}-tint`);
      token(`grade-${key}`);
      token(`grade-${key}-tint`);
    }
    expect(S_STAR_INK).toBe("text-grade-s");
    expect(UNGRADED_FILL).not.toMatch(/accent|sky|retry|grade/);
  });

  it("never reuse a lesson level's colour", () => {
    const levelColours = LANE_LOOKS.map((look) => token(look.color.replace(/^var\(--color-|\)$/g, "")));
    const gradeColours = GRADE_LETTERS.map((l) => token(`grade-${l.toLowerCase()}`));
    for (const colour of gradeColours) expect(levelColours).not.toContain(colour);
    // Nor a level's class names.
    const levelClasses = LANE_LOOKS.flatMap((look) => [look.text, look.bg, look.tint]);
    for (const letter of GRADE_LETTERS) {
      expect(levelClasses).not.toContain(LETTER_INK[letter]);
      expect(levelClasses).not.toContain(LETTER_FILL[letter]);
    }
  });

  it("pass WCAG AA (4.5:1) on every dark ground and on their own tint", () => {
    const grounds = ["paper", "surface", "raised", "sunken"].map(token);
    for (const letter of GRADE_LETTERS) {
      const key = letter.toLowerCase();
      const ink = token(`grade-${key}`);
      for (const ground of [...grounds, token(`grade-${key}-tint`)]) expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("Making the most of your team (key positioning)", () => {
  it("is named for what it measures, everywhere it is shown", () => {
    expect(AREA_INFO.positioning.name).toBe("Making the most of your team");
    const shown = JSON.stringify([AREA_INFO, REPORT_COMMENTS, REPORT_TIPS]);
    expect(shown).not.toMatch(/Result for your team/);
  });

  it("links the lesson on reading lost fights and strengthening the side that gives way", () => {
    expect(AREA_INFO.positioning.lessonId).toBe("frontline-or-backline");
    expect(lessonLink(AREA_INFO.positioning.lessonId!)?.href).toBe("/lessons/next-steps/frontline-or-backline");
  });
});
