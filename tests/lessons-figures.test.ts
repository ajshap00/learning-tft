import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons, validateLesson } from "@/lib/lessons";
import { FIGURE_CHOICES, FIGURE_KINDS, figureText, type FigureSpec } from "@/lib/lessons/figures";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import rawGold from "@/content/lessons/quick-start/03-gold.json";

/** One spec per choice of every enum parameter, plus the number-driven kinds at their edges. */
function everyChoice(): FigureSpec[] {
  const C = FIGURE_CHOICES;
  return [
    ...C.units.pick.map((pick) => ({ kind: "units", pick }) as FigureSpec),
    { kind: "units", pick: "costs", show: "pool" },
    ...C.starup.stars.map((stars) => ({ kind: "starup", stars }) as FigureSpec),
    ...C.bench.show.map((show) => ({ kind: "bench", show }) as FigureSpec),
    ...C.shop.show.map((show) => ({ kind: "shop", show }) as FigureSpec),
    ...C.trait.show.map((show) => ({ kind: "trait", show }) as FigureSpec),
    ...C.recipe.item.map((item) => ({ kind: "recipe", item }) as FigureSpec),
    ...C.items.show.map((show) => ({ kind: "items", show }) as FigureSpec),
    ...C.board.step.flatMap((step) => C.board.highlight.map((highlight) => ({ kind: "board", step, highlight }) as FigureSpec)),
    { kind: "stages", stage: "1-2" },
    { kind: "stages", stage: "2-4", focus: "carousel" },
    { kind: "stages", stage: "4-2", focus: "augment" },
    { kind: "gold", show: "interest", gold: 0 },
    { kind: "gold", show: "interest", gold: 80 },
    { kind: "gold", show: "income" },
    { kind: "gold", show: "growth" },
    { kind: "level", level: 1 },
    { kind: "level", level: 10 },
    { kind: "odds", levels: [3, 6, 9], cost: 4 },
    { kind: "odds", levels: [10] },
    { kind: "streak", results: "WLWLW" },
    { kind: "streak", results: "LLLLLL" },
    { kind: "health", show: "lobby" },
    { kind: "health", show: "places" },
    { kind: "health", show: "loss", stage: 5, survivors: 3 },
    ...C.augments.show.map((show) => ({ kind: "augments", show }) as FigureSpec),
    { kind: "checklist", title: "Before you roll", items: ["One line", "Another line"], ticked: [1] },
  ];
}

function lessonWith(figure: unknown) {
  const sections = rawGold.sections.map((s, i) => (i === 0 ? { ...s, figure } : s));
  return { ...rawGold, sections };
}

describe("card figures", () => {
  it("resolves every kind and every choice on the current set to plain props with alt text", () => {
    const specs = everyChoice();
    expect(new Set(specs.map((s) => s.kind))).toEqual(new Set(FIGURE_KINDS));
    for (const spec of specs) {
      const view = resolveFigure(spec);
      expect(view, JSON.stringify(spec)).not.toBeNull();
      expect(view!.kind).toBe(spec.kind);
      expect(view!.alt.length, JSON.stringify(spec)).toBeGreaterThan(20);
      expect(view!.alt).not.toMatch(/undefined|NaN|null/);
      expect(structuredClone(view)).toEqual(view);
    }
  });

  it("resolves every figure the lessons use", () => {
    for (const track of TRACK_IDS) {
      for (const lesson of getLessons(track)) {
        lesson.sections.forEach((section, i) => {
          if (!section.figure) return;
          expect(resolveFigure(section.figure), `${lesson.id} card ${i + 1}`).not.toBeNull();
        });
      }
    }
  });

  it("checklist text never names a unit, trait or item (pictures pick those from set data)", () => {
    const catalog = getCatalog(getSetLookup(currentSetNumber())!);
    const names = [...catalog.units, ...catalog.traits, ...catalog.components, ...catalog.recipes].map((x) => x.name).filter((n) => n.length >= 3);
    for (const track of TRACK_IDS) {
      for (const lesson of getLessons(track)) {
        for (const text of lesson.sections.flatMap((s) => figureText(s.figure))) {
          for (const name of names) expect(new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text), `${lesson.id}: "${text}" names ${name}`).toBe(false);
        }
      }
    }
  });

  it("keeps figure pictures lean: faces and icons, never a unit's whole card", () => {
    const view = resolveFigure({ kind: "board", step: "final", highlight: "carry" });
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/"ability"|"traits"|"description"|"recipe"/);
  });

  it("the loader accepts a good spec and rejects bad ones", () => {
    expect(validateLesson(lessonWith({ kind: "odds", levels: [7, 4] })).sections[0].figure).toEqual({ kind: "odds", levels: [4, 7] });
    const bad: [unknown, RegExp][] = [
      [{ kind: "picture" }, /kind" must be one of/],
      [{ kind: "units" }, /pick" is required/],
      [{ kind: "units", pick: "named" }, /pick" must be one of/],
      [{ kind: "units", pick: "costs", unit: "Someone" }, /unknown key "unit"/],
      [{ kind: "units", pick: "board", show: "pool" }, /goes only with pick "costs"/],
      [{ kind: "level", level: 11 }, /level" must be a whole number from 1 to 10/],
      [{ kind: "odds", levels: [] }, /levels" must list/],
      [{ kind: "stages", stage: "2-9" }, /stage" must be a stage-round/],
      [{ kind: "streak", results: "WWX" }, /results" must be/],
      [{ kind: "gold", show: "interest" }, /gold" is required/],
      [{ kind: "health", show: "loss", stage: 3 }, /survivors" must be/],
      [{ kind: "checklist", title: "A list", items: ["only one"] }, /items" must list/],
      [{ kind: "checklist", title: "A list", items: ["one", "two"], ticked: [2] }, /ticked" must list/],
      [{ kind: "checklist", title: "A list", items: ["{{nope}}", "two"] }, /Unknown placeholder/],
    ];
    for (const [figure, message] of bad) expect(() => validateLesson(lessonWith(figure)), JSON.stringify(figure)).toThrow(message);
  });

  it("fills a checklist's placeholders like any lesson line", () => {
    const lesson = validateLesson(lessonWith({ kind: "checklist", title: "Gold", items: ["Hold {{maxInterestGold}} gold", "Roll above it"] }));
    expect(lesson.sections[0].figure).toMatchObject({ items: ["Hold 50 gold", "Roll above it"] });
  });
});
