import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { toBoardDetail } from "@/lib/boards/detail";
import { AUGMENT_CATEGORIES, augmentPriority, carouselPriority, CAROUSEL_WEIGHT } from "@/lib/boards/priority";
import { itemsCarryId } from "@/lib/boards/present";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { componentShortName, pluralShortName } from "@/lib/sets/catalog";

/*
 * The board panel's priority rows (owner, 2026-11-16): "Carousel priority"
 * (the top three components by the weighted rule) and "Augment priority"
 * (Items, Combat and Economy, each once), and the positioning parts the
 * owner removed (the row list, the single-unit reason box, the jumper
 * toggle) staying gone.
 */

const data = getRecommendedBoards();
const db = getMetaDatabase();
const boards = data?.boards ?? [];
const shown = data && db ? boardsPage(data.boards, db.records).boards : [];
const lookup = getSetLookup(currentSetNumber())!;

const recipe = (a: string, b: string) => ({ recipe: [{ id: a }, { id: b }] });
const parts = new Set(["tear", "rod", "gloves", "belt", "vest"]);
const isPart = (id: string) => parts.has(id);

describe("carousel priority", () => {
  it("weighs the carry's components double, the main tank's once, ties by the carry's first item (owner's example)", () => {
    // Blue Buff (Tear + Tear), Archangel's (Rod + Tear), Jeweled Gauntlet (Rod + Gloves) on the carry: Tear, Rod, Gloves.
    expect(carouselPriority([recipe("tear", "tear"), recipe("rod", "tear"), recipe("rod", "gloves")], [], isPart)).toEqual(["tear", "rod", "gloves"]);
    // Two Belts on the tank (2) never pass one component on the carry twice (4); a tie keeps the carry's order.
    expect(carouselPriority([recipe("rod", "gloves")], [recipe("belt", "belt")], isPart)).toEqual(["rod", "gloves", "belt"]);
    expect(carouselPriority([recipe("rod", "rod")], [recipe("vest", "vest"), recipe("vest", "belt")], isPart)).toEqual(["rod", "vest", "belt"]);
    // Only components: special parts and items without a recipe are skipped.
    expect(carouselPriority([recipe("spatula", "rod"), { recipe: null }], [], isPart)).toEqual(["rod"]);
    expect(CAROUSEL_WEIGHT).toEqual({ carry: 2, tank: 1 });
  });

  it("shows up to three plain components on every saved board, in the weighted order rebuilt from the saved items", () => {
    expect(boards.length).toBeGreaterThan(0);
    for (const b of boards) {
      const ids = b.carouselPriority.map((c) => c.item.id);
      expect(ids.length, b.id).toBeGreaterThan(0);
      expect(ids.length, b.id).toBeLessThanOrEqual(3);
      expect(new Set(ids).size, b.id).toBe(ids.length);
      for (const c of b.carouselPriority) {
        // Components only, never finished items.
        expect(lookup.item(c.item.id)?.category, `${b.id}: ${c.item.id}`).toBe("part");
        expect(c.item.isComponent, b.id).toBe(true);
        expect(c.short, b.id).toBe(componentShortName(c.item.name));
      }
      // Rebuilt by hand from the pieces: the damage holder's components count 2, the main tank's 1.
      const damageId = itemsCarryId(b.pieces, b.carry.unit.id) ?? b.carry.unit.id;
      const damage = b.pieces.find((p) => p.unit.id === damageId)!;
      const tank = damageId !== b.carry.unit.id ? b.pieces.find((p) => p.unit.id === b.carry.unit.id) : b.tank && b.tank.unit.id !== damageId ? b.tank : null;
      const score = new Map<string, number>();
      const order: string[] = [];
      for (const [items, w] of [[damage.items, 2], [tank?.items ?? [], 1]] as const) {
        for (const item of items) {
          // The recipe in the site's one part order (lib/sets/catalog), as the carry's item cards list it.
          for (const id of (item.recipe ?? []).map((r) => r.id)) {
            if (lookup.item(id)?.category !== "part") continue;
            if (!score.has(id)) order.push(id);
            score.set(id, (score.get(id) ?? 0) + w);
          }
        }
      }
      const want = [...order].sort((x, y) => score.get(y)! - score.get(x)! || order.indexOf(x) - order.indexOf(y)).slice(0, 3);
      expect(ids, b.id).toEqual(want);
    }
  });

  it("uses the site's short names, plural where a line needs them", () => {
    const names = Object.fromEntries(
      ["Needlessly Large Rod", "Tear of the Goddess", "B.F. Sword", "Recurve Bow", "Sparring Gloves", "Chain Vest", "Negatron Cloak", "Giant's Belt"].map((n) => [n, componentShortName(n)]),
    );
    expect(Object.values(names)).toEqual(["Rod", "Tear", "Sword", "Bow", "Gloves", "Vest", "Cloak", "Belt"]);
    expect(["Tear", "Gloves"].map(pluralShortName)).toEqual(["Tears", "Gloves"]);
  });
});

describe("augment priority", () => {
  it("lists Items, Combat and Economy once each on every saved board", () => {
    for (const b of boards) expect([...b.augmentPriority].sort(), b.id).toEqual([...AUGMENT_CATEGORIES].sort());
  });

  it("follows the board's own kinds first, then the plan's usual order", () => {
    expect(augmentPriority({ ranked: ["COMBAT", "ITEMS", "ECON"], plan: "fast" })).toEqual(["COMBAT", "ITEMS", "ECON"]);
    // An emblem augment counts as Items; a kind outside the three (reroll) is skipped; missing kinds follow.
    expect(augmentPriority({ ranked: ["EMBLEM", "REROLL", "ECON"], plan: "reroll" })).toEqual(["ITEMS", "ECON", "COMBAT"]);
    expect(augmentPriority({ ranked: [], plan: "fast" })).toEqual(["ECON", "ITEMS", "COMBAT"]);
    expect(augmentPriority({ ranked: [], plan: "reroll" })).toEqual(["COMBAT", "ITEMS", "ECON"]);
    expect(augmentPriority({ ranked: [], plan: "reroll", itemsFirst: true })).toEqual(["ITEMS", "COMBAT", "ECON"]);
    expect(augmentPriority({ ranked: [], plan: "fast", itemsFirst: true })).toEqual(["ITEMS", "ECON", "COMBAT"]);
  });
});

describe("the panel payload", () => {
  it("carries both rows and links Carousel and Augment to their glossary entries", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const b of shown) {
      const d = toBoardDetail(b);
      expect(d.carousel.map((c) => c.item.id), b.id).toEqual(b.carouselPriority.map((c) => c.item.id));
      expect(d.augmentOrder, b.id).toEqual(b.augmentPriority);
      expect(d.anchors.carousel, b.id).toBeTruthy();
      expect(d.anchors.augment, b.id).toBeTruthy();
      // The old fact lines are gone.
      expect(JSON.stringify(d), b.id).not.toMatch(/Carousel, best first|Augments that suit|Augments, best first|leaves out/);
    }
  });
});

describe("positioning parts the owner removed (2026-11-16)", () => {
  const source = readFileSync(path.join(process.cwd(), "components", "boards", "GuidedBoard.tsx"), "utf8");

  it("renders no visible row list, no single-unit reason box and no jumper toggle", () => {
    expect(source).not.toMatch(/jumpers go for|setDivers|guide\.divers|diversLine/);
    expect(source).not.toMatch(/Tap a unit|setSelected|aria-describedby|onFocus|ReasonLine/);
    // The only row-by-row list is the screen-reader one (the other list is the stage's trait chips).
    expect(source).toMatch(/<figcaption className="sr-only">/);
    expect(source.match(/<ul/g)?.length).toBe(2);
    expect(source).toMatch(/<ul aria-label="Traits switched on"/);
    // The 3-step build gave way to the Early / Mid / Late boards (owner, 2026-11-18).
    expect(source).not.toMatch(/Build it in 3 steps|Show all|guide\.steps|BUILD_STEPS/);
    // What stays: the edges and the starting-position line.
    for (const text of ["Early game", "Mid game", "Late game", "Front (enemy side)", "Back", "This is a starting position. Watch which unit gets hit first, then adjust.", "Positioning lesson"]) expect(source).toContain(text);
  });

  it("sends no reason lines or alternate layout to any board's panel", () => {
    for (const b of shown) {
      const { guide } = toBoardDetail(b);
      expect(JSON.stringify(guide), b.id).not.toMatch(/"(text|divers|diversLine|moved|reason)"\s*:/);
    }
  });
});
