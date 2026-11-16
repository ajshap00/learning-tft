import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons, lessonValues, validateLesson as validateWith } from "@/lib/lessons";
import { FIGURE_CHOICES, FIGURE_KINDS, FINAL_ONLY_HIGHLIGHTS, figureText, type FigureSpec } from "@/lib/lessons/figures";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { healthBar, hybridNote, resolveFigure, SHOP_BUTTONS_LEVEL, type FigureView } from "@/lib/lessons/figure-resolve";
import { hexesTouch } from "@/lib/lessons/example-boards";
import rules from "@/data/rules.json";
import { getReplays } from "@/lib/lessons/replays";
import { resolveScene } from "@/lib/lessons/scenario-scene";
import rawGold from "@/content/lessons/quick-start/03-gold.json";

/** The gold lesson names worked examples (lib/lessons/rule-examples.ts), so it is checked with every lesson value. */
const validateLesson = (raw: unknown) => validateWith(raw, lessonValues());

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
    ...C.board.step.flatMap((step) =>
      C.board.highlight.filter((highlight) => step === "final" || !FINAL_ONLY_HIGHLIGHTS.includes(highlight)).map((highlight) => ({ kind: "board", step, highlight }) as FigureSpec),
    ),
    ...C.board.step.map((step) => ({ kind: "board", step, highlight: "none", traits: true }) as FigureSpec),
    { kind: "shop", show: "buttons", level: 1 },
    { kind: "shop", show: "buttons", level: 10 },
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
    { kind: "health", show: "loss", stage: 4, survivors: 2, health: 30 },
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
      [{ kind: "health", show: "loss", stage: 3, survivors: 2, health: 0 }, /health" must be a whole number from 1 to 100/],
      [{ kind: "health", show: "loss", stage: 3, survivors: 2, health: 101 }, /health" must be a whole number from 1 to 100/],
      [{ kind: "health", show: "lobby", health: 50 }, /go only with show "loss"/],
      [{ kind: "shop", show: "buttons", level: 11 }, /level" must be a whole number from 1 to 10/],
      [{ kind: "shop", show: "row", level: 5 }, /level" goes only with show "buttons"/],
      [{ kind: "board", step: "early", highlight: "melee-carry" }, /goes only with step "final"/],
      [{ kind: "board", step: "mid", highlight: "carry-and-tank" }, /goes only with step "final"/],
      [{ kind: "board", step: "final", highlight: "none", traits: "yes" }, /traits" must be true/],
      [{ kind: "checklist", title: "A list", items: ["only one"] }, /items" must list/],
      [{ kind: "checklist", title: "A list", items: ["one", "two"], ticked: [2] }, /ticked" must list/],
      [{ kind: "checklist", title: "A list", items: ["{{nope}}", "two"] }, /Unknown placeholder/],
    ];
    for (const [figure, message] of bad) expect(() => validateLesson(lessonWith(figure)), JSON.stringify(figure)).toThrow(message);
  });

  it("the loader keeps the new optional parameters", () => {
    const keep = (figure: unknown) => validateLesson(lessonWith(figure)).sections[0].figure;
    expect(keep({ kind: "shop", show: "buttons", level: 8 })).toEqual({ kind: "shop", show: "buttons", level: 8 });
    expect(keep({ kind: "health", show: "loss", stage: 4, survivors: 3, health: 42 })).toEqual({ kind: "health", show: "loss", stage: 4, survivors: 3, health: 42 });
    expect(keep({ kind: "board", step: "mid", highlight: "none", traits: true })).toEqual({ kind: "board", step: "mid", highlight: "none", traits: true });
    expect(keep({ kind: "board", step: "final", highlight: "melee-carry" })).toEqual({ kind: "board", step: "final", highlight: "melee-carry" });
  });

  it("health loss starts from the given health, or the starting health when none is given", () => {
    const at = (health?: number) => resolveFigure({ kind: "health", show: "loss", stage: 4, survivors: 3, ...(health ? { health } : {}) }) as Extract<FigureView, { kind: "health"; show: "loss" }>;
    expect(at().before).toBe(rules.startingHealth);
    const low = at(40);
    expect(low.before).toBe(40);
    expect(low.alt).toContain(`taking 40 health down to ${40 - low.damage}`);
    const out = at(5);
    expect(out.alt).toMatch(/down to 0, which knocks you out\.$/);
  });

  it("the health-lost bar is measured against the starting health, so low health reads as a short bar", () => {
    const max = rules.startingHealth;
    const low = healthBar(20, 7);
    expect(low).toEqual({ max, after: 13, kept: 13 / max, lost: 7 / max });
    expect(low.kept + low.lost).toBeCloseTo(20 / max);
    const full = healthBar(max, 10);
    expect(full.kept + full.lost).toBeCloseTo(1);
    expect(healthBar(5, 11)).toMatchObject({ after: 0, kept: 0, lost: 5 / max });
    const over = healthBar(max + 20, 10);
    expect(over.kept + over.lost).toBeLessThanOrEqual(1);
    const view = resolveFigure({ kind: "health", show: "loss", stage: 4, survivors: 3, health: 20 }) as Extract<FigureView, { kind: "health"; show: "loss" }>;
    expect(view.bar).toEqual(healthBar(20, view.damage));
    expect(view.bar.kept + view.bar.lost).toBeCloseTo(20 / max);
  });

  it("the shop buttons show the given level, and \"max\" with no Buy XP cost at the top level", () => {
    const at = (level?: number) => resolveFigure({ kind: "shop", show: "buttons", ...(level ? { level } : {}) }) as Extract<FigureView, { kind: "shop"; show: "buttons" }>;
    expect(at().level).toBe(SHOP_BUTTONS_LEVEL);
    const eight = at(8);
    expect(eight).toMatchObject({ level: 8, atTop: false });
    expect(eight.xp.need).toBe(rules.xpToLevel9);
    expect(eight.alt).toContain(`level 8, ${Math.round(rules.xpToLevel9 / 2)} of ${rules.xpToLevel9} experience`);
    const top = at(rules.maxLevel);
    expect(top).toMatchObject({ level: rules.maxLevel, atTop: true });
    expect(top.alt).toContain("the top level, so there is no experience left to buy");
    expect(top.alt).not.toContain("Buy XP");
  });

  it("stage alt text reads naturally for every round kind (\"an augment round\")", () => {
    const augment = resolveFigure({ kind: "stages", stage: "2-1", focus: "augment" })!;
    expect(augment.alt).toContain("stage 2 round 1, an augment round.");
    expect(augment.alt).not.toMatch(/\ba augment|fight a player round|monsters round/);
    expect(resolveFigure({ kind: "stages", stage: "2-4" })!.alt).toContain("a carousel round");
    expect(resolveFigure({ kind: "stages", stage: "2-3" })!.alt).toContain("a fight against a player");
  });

  it("damage types say why Hybrid is missing only when the whole set has none", () => {
    const attack = { role: { damage: "attack" as const, job: "tank" as const } };
    const hybrid = { role: { damage: "hybrid" as const, job: "fighter" as const } };
    expect(hybridNote([attack], [attack])).toMatch(/no Hybrid units/);
    expect(hybridNote([attack, hybrid], [attack])).toBeNull();
    expect(hybridNote([attack, hybrid], [attack, hybrid])).toBeNull();
    const view = resolveFigure({ kind: "units", pick: "damage-types" }) as Extract<FigureView, { kind: "units" }>;
    const catalog = getCatalog(getSetLookup(currentSetNumber())!);
    const setHasHybrid = catalog.units.some((u) => u.role?.damage === "hybrid");
    const shownHybrid = view.rows[0].units.some((u) => u.note === "Hybrid");
    expect(Boolean(view.note)).toBe(!setHasHybrid);
    if (setHasHybrid) expect(view.note).toBeUndefined();
    if (!setHasHybrid) expect(shownHybrid).toBe(false);
  });

  it("board trait lists come from the step's own traits, switched-on first, at most six", () => {
    for (const step of FIGURE_CHOICES.board.step) {
      const view = resolveFigure({ kind: "board", step, highlight: "none", traits: true }) as Extract<FigureView, { kind: "board" }>;
      const list = view.traitList!;
      expect(list.length).toBeGreaterThan(0);
      expect(list.length).toBeLessThanOrEqual(6);
      const firstOff = list.findIndex((t) => t.tier === "inactive");
      if (firstOff >= 0) expect(list.slice(firstOff).every((t) => t.tier === "inactive")).toBe(true);
      expect(view.alt).toMatch(/Traits switched on: .+ with \d|No trait is switched on yet\./);
    }
    expect(resolveFigure({ kind: "board", step: "final", highlight: "none" })).not.toHaveProperty("traitList");
  });

  it("the carry-and-tank highlights outline both units, and the melee carry's tank touches it", () => {
    for (const highlight of ["carry-and-tank", "melee-carry"] as const) {
      const view = resolveFigure({ kind: "board", step: "final", highlight }) as Extract<FigureView, { kind: "board" }>;
      const marked = view.pieces.filter((p) => p.marked);
      expect(marked, highlight).toHaveLength(2);
      if (highlight === "melee-carry") {
        expect(hexesTouch(marked[0], marked[1])).toBe(true);
        expect(view.note).toMatch(/^Outlined: the melee carry and its tank (right beside it|just in front of it|just behind it)$/);
      }
    }
  });

  it("hexes touch as the board draws them (odd rows half a space to the right)", () => {
    expect(hexesTouch({ row: 1, col: 0 }, { row: 0, col: 1 })).toBe(true);
    expect(hexesTouch({ row: 0, col: 1 }, { row: 1, col: 0 })).toBe(true);
    expect(hexesTouch({ row: 1, col: 0 }, { row: 0, col: 0 })).toBe(true);
    expect(hexesTouch({ row: 2, col: 3 }, { row: 1, col: 2 })).toBe(true);
    expect(hexesTouch({ row: 2, col: 3 }, { row: 1, col: 4 })).toBe(false);
    expect(hexesTouch({ row: 2, col: 5 }, { row: 2, col: 6 })).toBe(true);
    expect(hexesTouch({ row: 0, col: 0 }, { row: 2, col: 0 })).toBe(false);
  });

  it("fills a checklist's placeholders like any lesson line", () => {
    const lesson = validateLesson(lessonWith({ kind: "checklist", title: "Gold", items: ["Hold {{maxInterestGold}} gold", "Roll above it"] }));
    expect(lesson.sections[0].figure).toMatchObject({ items: ["Hold 50 gold", "Roll above it"] });
  });
});

describe("a situation's recipe figure draws its own moment", () => {
  // Every worked situation (lessons and replays) whose picture has components waiting and whose walkthrough draws a carry or opening recipe.
  const situations = TRACK_IDS.flatMap((track) =>
    getLessons(track).flatMap((lesson) => [
      ...(lesson.scenarios ?? []).map((s) => ({ where: `${lesson.id}/${s.id}`, s })),
      ...getReplays(lesson.id).flatMap((r) => r.situations.map((s) => ({ where: `${lesson.id}/${r.id}/${s.id}`, s }))),
    ]),
  ).filter(({ s }) => s.scene.parts && s.figure?.kind === "recipe" && (s.figure.item === "carry" || s.figure.item === "opening"));

  it("finds the situations to check", () => expect(situations.length).toBeGreaterThan(0));

  it.each(situations.map((x) => [x.where, x.s] as const))("%s: the components and holder are the picture's", (_where, s) => {
    const scene = resolveScene(s.scene, s.state)!;
    const view = resolveFigure(s.figure!, { spec: s.scene, state: s.state });
    expect(view?.kind).toBe("recipe");
    if (view?.kind !== "recipe") return;
    expect(view.parts.map((p) => p.name).sort()).toEqual(scene.parts.slice(0, 2).map((p) => p.name).sort());
    const outlined = scene.pieces.filter((p) => p.marked).map((p) => p.face.name);
    if (s.scene.highlight === "carry" || s.scene.highlight === "carry-and-tank") expect(outlined).toContain(view.holder?.face.name);
  });
});
