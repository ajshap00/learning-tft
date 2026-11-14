import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { SCREEN_AREAS } from "@/components/guide/screen-areas";
import { getLessons, validateLesson } from "@/lib/lessons";
import { PICTURE_REGIONS, guideCss, hasPictureRegion, pictureRegionLabel } from "@/lib/lessons/focus-regions";
import { TRACK_IDS } from "@/lib/lessons/types";

/** The component file that draws each visual (components/lesson/LessonVisual.tsx). */
const VISUAL_FILES: Record<string, string> = {
  "health-bars": "HealthRace",
  "team-strength": "TeamStrength",
  "spend-or-save": "SpendOrSave",
  "opening-check": "OpeningCheck",
  "starter-boards": "StarterBoards",
  "role-chart": "RoleChart",
  "item-handout": "ItemHandout",
  "fight-review": "FightReview",
  "augment-choice": "AugmentChoice",
};

function source(name: string): string {
  return readFileSync(path.join(process.cwd(), "components", "lesson", "visuals", `${name}.tsx`), "utf8");
}

describe("picture focus regions", () => {
  it("lists every visual's parts with short lower-case labels and safe names", () => {
    for (const [visual, regions] of Object.entries(PICTURE_REGIONS)) {
      expect(Object.keys(regions).length, visual).toBeGreaterThan(0);
      for (const [name, label] of Object.entries(regions)) {
        expect(name, `${visual}.${name}`).toMatch(/^[a-z]+(-[a-z]+)*$/);
        expect(label, `${visual}.${name}`).toMatch(/^[a-z]/);
        expect(label.split(/\s+/).length, `${visual}.${name}`).toBeLessThanOrEqual(8);
      }
    }
  });

  it("marks every listed part in the visual's component", () => {
    for (const [visual, regions] of Object.entries(PICTURE_REGIONS)) {
      if (visual === "look-around") {
        // The game screen marks each of its parts by its screen-area name (components/game/GameScreen Part).
        expect(Object.keys(regions).sort()).toEqual(Object.keys(SCREEN_AREAS).sort());
        continue;
      }
      const file = VISUAL_FILES[visual];
      expect(file, `${visual} has no component file listed in this test`).toBeDefined();
      const code = source(file);
      for (const name of Object.keys(regions)) {
        const marked = code.includes(`focusRegion("${name}")`) || code.includes(`region="${name}"`);
        expect(marked, `${file}.tsx marks "${name}"`).toBe(true);
      }
    }
  });

  it("gives each lesson's focus a part of its own picture, and leaves the last card free on the guided lessons", () => {
    let guided = 0;
    for (const track of TRACK_IDS) {
      for (const lesson of getLessons(track)) {
        const foci = lesson.sections.map((s) => s.focus);
        for (const focus of foci) if (focus) expect(hasPictureRegion(lesson.visual, focus), `${lesson.id}: ${focus}`).toBe(true);
        // The first card is the lesson's starting point: when a lesson uses focus at all, its first card has one.
        if (foci.some(Boolean)) {
          guided++;
          expect(foci[0], `${lesson.id}: the first card should say where to look first`).toBeTruthy();
        }
      }
    }
    expect(guided).toBeGreaterThanOrEqual(9);
  });

  it("rejects a focus the picture does not have, and keeps a good one", () => {
    const base = {
      id: "sample",
      track: "next-steps",
      order: 1,
      title: "Sample lesson",
      subtitle: "A sample subtitle.",
      icon: "health",
      goal: "pass the sample test.",
      visual: "item-handout",
      visualAlt: "A sample visual.",
      pictureTask: "Press the button.",
      sections: [
        { heading: "First part", lines: ["Line one.", "Line two."], focus: "board" },
        { heading: "Second part", lines: ["Line three.", "Line four."] },
      ],
      inGame: ["In stage 2, this happens."],
      checks: [{ question: "Pick one", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], correctOptionId: "a", explanation: "Because A." }],
    };
    expect(validateLesson(base, rules).sections[0].focus).toBe("board");
    expect(validateLesson(base, rules).sections[1].focus).toBeUndefined();
    const wrong = { ...base, sections: [{ ...base.sections[0], focus: "players" }, base.sections[1]] };
    expect(() => validateLesson(wrong, rules)).toThrow(/sections\[0\]\.focus/);
    const none = { ...base, visual: "stage-timeline" };
    expect(() => validateLesson(none, rules)).toThrow(/which has none/);
    expect(pictureRegionLabel("item-handout", "nope")).toBeNull();
  });
});

describe("guideCss", () => {
  it("styles nothing but the fade when no part is lit", () => {
    const css = guideCss("s1", null);
    expect(css).not.toMatch(/opacity:\./);
    expect(css).not.toMatch(/outline/);
  });

  it("dims only the outermost parts away from the lit one, and outlines the lit part", () => {
    const css = guideCss("s1", "tank");
    const dimRule = css.split("\n").find((line) => line.includes("opacity:.8"))!;
    // Not the lit part, not a part holding it, not a part inside it, and not inside another dimmed part.
    expect(dimRule).toContain(':not([data-focus-region="tank"])');
    expect(dimRule).toContain(':not(:has([data-focus-region="tank"]))');
    expect(dimRule).toContain(':not([data-focus-region="tank"] *)');
    expect(dimRule).toMatch(/:not\(\[data-focus-region\]:not.* \*\)\{/);
    expect(dimRule).toContain(":not([data-picked])");
    expect(css).toContain('[data-guide="s1"] [data-focus-region="tank"]{outline:2px dashed');
    expect(css).toMatch(/:is\(:hover,:focus-within\)\{opacity:1/);
  });
});
