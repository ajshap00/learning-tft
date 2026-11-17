import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import type { BoardPiece } from "@/lib/boards/derive";
import { unitEffects } from "@/lib/boards/derive";
import { applyOwnerMoves, generateLayout, hexesTouch, layoutUnit, SCREEN_DIRECTIONS, type Hex, type Layout, type LayoutUnit } from "@/lib/boards/positioning";
import { guidedLayout, unitFacts } from "@/lib/boards/positioning-text";
import { itemsCarryId } from "@/lib/boards/present";
import { BOARD_COLS, BOARD_ROWS } from "@/lib/game/sandbox";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, STAT_WORDS, type UnitView } from "@/lib/sets/catalog";

/*
 * The guided board's words (lib/boards/positioning-text): the three build
 * steps, worded from the layout's reason codes and the units' own facts.
 * Synthetic units for the wording; every shown board for the general checks.
 * The guided board shows no per-unit reason lines and no divers layout
 * (owner, 2026-11-16), so the payload carries neither.
 */

const word = (kind: "offensive" | "defensive") => Object.values(STAT_WORDS).find((s) => s.kind === kind)!.word;
const DAMAGE = { statWords: [word("offensive")] };
const DEFENSE = { statWords: [word("defensive")] };

type Spec = { id: string; name: string; job: LayoutUnit["job"]; ranged?: boolean; ability?: string; items?: (typeof DAMAGE)[]; cost?: number; health?: number };
function board(specs: Spec[]) {
  const units: LayoutUnit[] = specs.map((s) => ({
    unitId: s.id,
    cost: s.cost ?? 1,
    ranged: s.ranged ?? false,
    job: s.job,
    ability: s.ability ?? null,
    health: s.health ?? 600,
    stars: 1,
    slots: 1,
    items: (s.items ?? []).map((i) => ({ kind: i === DAMAGE ? ("offensive" as const) : ("defensive" as const), text: null })),
    traitTexts: [],
  }));
  const pieces = specs.map((s) => ({
    unit: { id: s.id, name: s.name, ranged: s.ranged ?? false, role: s.job ? { job: s.job, damage: "attack" } : undefined, ability: s.ability ? { text: s.ability } : null } as unknown as UnitView,
    items: (s.items ?? []) as unknown as BoardPiece["items"],
  }));
  const layout = generateLayout(units);
  return { layout, guide: guidedLayout({ pieces, layout }) };
}
describe("build steps", () => {
  const specs: Spec[] = [
    { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
    { id: "f", name: "Brawly", job: "fighter", cost: 3 },
    { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    { id: "s", name: "Sturdo", job: "caster", ranged: true, cost: 3, health: 900, items: [DEFENSE] },
    { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2, health: 500 },
  ];

  it("lists units in build order with the three steps worded for the board", () => {
    const { guide } = board(specs);
    expect(guide.units.map((u) => u.step)).toEqual(["front", "front", "carry", "rest", "rest"]);
    expect(guide.steps.map((s) => s.title)).toEqual(["Build the frontline", "Position and protect your carries", "Position the remaining units to maximize the composition"]);
    expect(guide.steps[0].line).toBe("Rocky and Brawly form one front row, with Rocky in front of your carry's side, so they take the first hits. Fighters join the line because the board is short on tanks.");
    // Default positions only (owner, 2026-11-16): no unit is set beside the carry as a guard; the front line protects it.
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, behind your front line and as far from the enemy as it can get.");
    expect(guide.steps[2].line).toMatch(/^Everyone else goes where they help most: fighters close behind the front line, ranged units spread out in the back/);
  });

  it("names a secondary carry beside the carry, and the far corner when a support whose help reaches anywhere takes it", () => {
    const { layout, guide } = board([...specs, { id: "g", name: "Gunny", job: "marksman", ranged: true, cost: 2, items: [DAMAGE, DAMAGE] }, { id: "h", name: "Helpy", job: "caster", ranged: true, cost: 5, ability: "Grant allies Shield for a short time." }]);
    expect(layout.placements.find((p) => p.unitId === "g")!.reason).toBe("SECOND_CARRY");
    expect(layout.placements.find((p) => p.unitId === "h")!.reason).toBe("BACK_FAR_CORNER");
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, with Gunny beside it as a second damage dealer behind the same front line.");
    expect(guide.steps[2].line).toMatch(/Helpy in the far back corner, since its help reaches allies from anywhere and the corner keeps it safe longest\.$/);
  });

  it("never sets a guard beside the carry, and leaves a carry alone rather than give it a neighbor with no purpose", () => {
    const { guide } = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
      { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2 },
    ]);
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, behind your front line and as far from the enemy as it can get.");
    expect(guide.steps[1].line).not.toMatch(/sturd/i);
    expect(Object.keys(guide).sort()).toEqual(["side", "steps", "units"]);
    for (const u of guide.units) expect(Object.keys(u).sort()).toEqual(["hexes", "piece", "role", "step"]);
  });

  it("words an assassin carry by its ability, and a tank holding the items without a carry as the main tank", () => {
    const leap = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "x", name: "Leapy", job: "assassin", cost: 4, items: [DAMAGE, DAMAGE, DAMAGE], ability: "Leap to the farthest enemy and strike." },
    ]).guide;
    expect(leap.steps[1].line).toBe("Leapy's ability leaps onto a far or weak enemy, so it starts on the edge of your board, ready to jump.");
    const tankHolds = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
      { id: "m", name: "Magda", job: "caster", ranged: true },
    ]).guide;
    expect(tankHolds.steps[1].line).toBe("Rocky holds this board's items as its main tank, so it stays in front while the rest of the team deals the damage.");
  });

  it("says a melee carry starts behind the tank, and a board with no carry has none to hide", () => {
    const melee = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "c", name: "Slasher", job: "fighter", cost: 4, items: [DAMAGE, DAMAGE] },
    ]).guide;
    expect(melee.steps[1].line).toBe("Slasher fights up close, so it starts in the second row, right behind Rocky.");
    const none = board([
      { id: "t", name: "Rocky", job: "tank" },
      { id: "m", name: "Magda", job: "caster", ranged: true },
    ]).guide;
    expect(none.units.some((u) => u.role === "carry")).toBe(false);
    expect(none.steps[1].line).toBe("No unit on this board holds damage items, so there is no carry to hide.");
  });

  it("words a lone front, a split front and a tank carry from the formation", () => {
    const lone = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE], ability: "Taunt, forcing enemies to attack this champion." },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
      { id: "s", name: "Stony", job: "tank", cost: 1 },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    ]).guide;
    expect(lone.steps[0].line).toMatch(/^Rocky stands alone in the middle of the front row, so the enemy's first attacks and spells all land on it\. Its ability pays off when the enemy focuses it\. (Bulky and Stony|Stony and Bulky) wait two rows back, behind it, so Rocky stays the nearest target, and join the fight fresh\.$/);
    const split = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
      { id: "s", name: "Stony", job: "tank", cost: 1 },
      { id: "c", name: "Slasher", job: "fighter", cost: 4, items: [DAMAGE, DAMAGE] },
    ]).guide;
    expect(split.steps[0].line).toMatch(/^Rocky stands in front of your carry's side, and (Stony and Bulky|Bulky and Stony) hold the far side, so your carry's flank is not where the crowd forms\.$/);
    const brute = board([
      { id: "x", name: "Brutus", job: "tank", cost: 4, items: [DAMAGE, DAMAGE, DEFENSE] },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
    ]).guide;
    expect(brute.steps[0].line).toMatch(/^Brutus stands alone in the middle of the front row, so the enemy's first attacks and spells all land on it\. It is a tank that also holds damage items/);
    expect(brute.steps[1].line).toBe("Brutus is the carry and the front line at once, so the units behind it are there to keep it fighting.");
  });

});

describe("every shown board's lines", () => {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const shown = data && db ? boardsPage(data.boards, db.records).boards : [];

  it("place every unit once and word all three steps plainly", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const b of shown) {
      const guide = guidedLayout(b);
      expect(guide.units).toHaveLength(b.pieces.length);
      expect(guide.units.map((u) => u.piece).sort((x, y) => x - y), b.id).toEqual(b.pieces.map((_, i) => i));
      expect(guide.steps.map((s) => s.id), b.id).toEqual(["front", "carry", "rest"]);
      for (const s of guide.steps) {
        expect(s.line.length, b.id).toBeGreaterThan(0);
        expect(s.line, b.id).not.toMatch(/undefined|null|NaN|[A-Z]{2,}_[A-Z]/);
      }
      // Default positions only: no guard beside the carry, nothing tied to an opponent.
      expect(guide.steps.map((s) => s.line).join(" "), b.id).not.toMatch(/sturd|diver|assassins? (?:jump|target)|against /i);
    }
  });

  it("name the same carry as the Items list's Carry mark", () => {
    for (const b of shown) {
      const guide = guidedLayout(b);
      const carry = guide.units.find((u) => u.role === "carry");
      expect(carry ? b.pieces[carry.piece].unit.id : null, b.id).toBe(itemsCarryId(b.pieces, b.carry.unit.id));
    }
  });
});

/*
 * Every spot word in the step lines agrees with the picture (owner, 2026-11-16: an owner's hand move left
 * "behind" on a unit that no longer stood there). Checked here from the hexes alone, by its own reading of the
 * words, on every board and on every single owner move a board accepts, so no future move can leave a line
 * that contradicts where a unit stands.
 */
type Board = { pieces: readonly Pick<BoardPiece, "unit" | "items">[]; layout: Layout };
const screenX = (h: Hex) => h.col + (h.row % 2) / 2;
const isEdge = (h: Hex) => h.col === 0 || h.col === BOARD_COLS - 1;
const sideWord = (h: Hex, side: "left" | "right") => {
  const s = h.col < (BOARD_COLS - 1) / 2 ? "left" : h.col > (BOARD_COLS - 1) / 2 ? "right" : null;
  return s === null ? "in the middle" : s === side ? "on your carry's side" : "on the far side";
};
const ROWS_BACK = ["in the front row", "one row back", "two rows back", "in the back row"];
const names = (list: string) => list.split(/, | and /);

function spotProblems(b: Board, lines: string[] = guidedLayout(b).steps.map((s) => s.line)): string[] {
  const { layout } = b;
  const problems: string[] = [];
  const [front, carryLine, restLine] = lines;
  const hexesOf = (n: string) => layout.placements.filter((p) => unitFacts(b.pieces[p.index]).name === n).map((p) => p.hexes[0]);
  const all = layout.placements.map((p) => p.hexes[0]);
  const touchesAny = (h: Hex) => all.some((o) => hexesTouch(h, o));
  /** Each unit named must have some copy where `ok` holds. */
  const expectSpot = (n: string, what: string, ok: (h: Hex) => boolean) => {
    const hs = hexesOf(n);
    if (hs.length === 0) problems.push(`"${n}" (${what}) is not on the board`);
    else if (!hs.some(ok)) problems.push(`${n} is not ${what}`);
  };
  const carry = layout.placements.find((p) => p.unitId === layout.carryId)?.hexes[0];
  const side = layout.side;

  // Step 1.
  const lone = front.match(/^(.+?) stands alone (in the middle of the front row|in the front row)/);
  const anchor = lone ? hexesOf(lone[1])[0] : undefined;
  if (lone && anchor) {
    if (anchor.row !== 0 || touchesAny(anchor)) problems.push(`${lone[1]} is not alone in the front row`);
    if (lone[2].includes("middle") && Math.abs(anchor.col - (BOARD_COLS - 1) / 2) > 1) problems.push(`${lone[1]} is not in the middle`);
    const group = front.match(/(?:\. |, and )([^.]+?) waits? two rows back, behind it/);
    if (group) {
      const hs = names(group[1]).map((n) => hexesOf(n).find((h) => h.row === anchor.row + 2));
      if (hs.some((h) => !h)) problems.push(`${group[1]}: not all two rows back`);
      const line = hs.filter((h): h is Hex => Boolean(h));
      // Behind it: one stands directly behind the anchor, and the rest reach it through each other.
      const reached = line.filter((h) => Math.abs(screenX(h) - screenX(anchor)) <= 0.5);
      for (let grew = reached.length > 0; grew; ) {
        grew = false;
        for (const h of line) {
          if (!reached.includes(h) && reached.some((r) => hexesTouch(r, h))) {
            reached.push(h);
            grew = true;
          }
        }
      }
      if (reached.length !== line.length) problems.push(`${group[1]} do not stand together behind ${lone[1]}`);
    }
  }
  for (const m of front.matchAll(/(?:^|\. |, and )([^.,]+?) waits (in the front row|one row back|two rows back|in the back row)(?: (in the middle|on your carry's side|on the far side))?(?:, next to ([^,.]+))?/g)) {
    const [, n, row, sideSaid, by] = m;
    expectSpot(n, `${row} ${sideSaid ?? ""}${by ? ` next to ${by}` : ""}`, (h) => ROWS_BACK[h.row] === row && (!sideSaid || sideWord(h, side) === sideSaid) && (!by || hexesOf(by).some((o) => hexesTouch(h, o))));
  }
  const split = front.match(/^(.+?) stands in front of your carry's side, and (.+?) holds? the far side/);
  if (split) {
    expectSpot(split[1], "in front of the carry side", (h) => h.row === 0 && sideWord(h, side) !== "on the far side");
    for (const n of names(split[2])) expectSpot(n, "in front on the far side", (h) => h.row === 0 && sideWord(h, side) === "on the far side");
  }
  const wall = front.match(/^(.+?) form one front row/);
  if (wall) for (const n of names(wall[1])) expectSpot(n, "in the front row", (h) => h.row === 0);
  const leads = front.match(/(?:with |^)(.+?)(?: leads a front row of \d+ units, standing)? in front of your carry's side, so/);
  if (leads) expectSpot(leads[1].replace(/^.* with /, ""), "in front of the carry side", (h) => h.row === 0 && sideWord(h, side) !== "on the far side");

  // Step 2.
  const beside = carryLine.match(/with (.+?) beside it/);
  if (beside && carry) expectSpot(beside[1], "beside the carry", (h) => hexesTouch(h, carry));
  const rightBehind = carryLine.match(/right behind (.+?)\./);
  if (rightBehind && carry && rightBehind[1] !== "your front line") expectSpot(rightBehind[1], "in front of the carry, touching it", (h) => hexesTouch(h, carry) && h.row < carry.row);
  if (carry) {
    const corner = carry.row === BOARD_ROWS - 1 && isEdge(carry);
    if (/starts in the back corner|goes in a back corner/.test(carryLine) && !corner) problems.push("the carry is not in a back corner");
    if (/on the edge of your board/.test(carryLine) && !isEdge(carry)) problems.push("the carry is not on the edge");
    if (/the edge of your back rows/.test(carryLine) && !(isEdge(carry) && carry.row >= 2)) problems.push("the carry is not on the edge of the back rows");
    if (/the back row, a step in from the edge/.test(carryLine) && !(carry.row === BOARD_ROWS - 1 && (carry.col === 1 || carry.col === BOARD_COLS - 2))) problems.push("the carry is not a step in from the back corner");
    const row = carryLine.match(/starts in the (second|third|back) row/);
    if (row && carry.row !== ["front", "second", "third", "back"].indexOf(row[1])) problems.push(`the carry is not in the ${row[1]} row`);
  }

  // Step 3.
  const far = restLine.match(/, (.+?) in the far back corner/);
  if (far) expectSpot(far[1].replace(/^.*, /, ""), "in the far back corner", (h) => h.row === BOARD_ROWS - 1 && h.col === (side === "left" ? BOARD_COLS - 1 : 0));
  return problems;
}

describe("every spot word agrees with the picture", () => {
  const setNumber = currentSetNumber();
  const catalog = getCatalog(getSetLookup(setNumber)!);
  const boards = getRecommendedBoards(setNumber)?.boards ?? [];

  it("on every board as shown", () => {
    expect(boards.length).toBeGreaterThan(0);
    for (const v of boards) expect(spotProblems(v), v.id).toEqual([]);
  });

  it("after any single owner move a board accepts", () => {
    let tried = 0;
    for (const v of boards) {
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      for (const p of v.layout.placements) {
        for (const to of SCREEN_DIRECTIONS) {
          const moved = applyOwnerMoves(units, v.layout, [{ unit: p.unitId, to }]);
          if (moved.problems.length > 0) continue;
          tried++;
          expect(spotProblems({ pieces: v.pieces, layout: moved.layout }), `${v.id}: ${p.unitId} ${to}`).toEqual([]);
        }
      }
    }
    expect(tried).toBeGreaterThan(boards.length);
  });

  it("catches a line that puts a unit behind the anchor when it stands apart", () => {
    // A lone front whose wings stand apart, one directly behind the anchor and one cut off by another unit.
    const base = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE], ability: "Taunt, forcing enemies to attack this champion." },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
      { id: "s", name: "Stony", job: "tank", cost: 1 },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    ]);
    const anchor = base.layout.placements.find((p) => p.reason === "FRONT_ANCHOR")!;
    const [w1, w2] = base.layout.placements.filter((p) => p.reason === "SECOND_LINE");
    const place = (p: typeof w1, h: Hex) => ({ ...p, hexes: [h], row: h.row, col: h.col });
    const apart = {
      ...base.layout,
      placements: base.layout.placements.map((p) => (p === w1 ? place(p, { row: 2, col: anchor.col }) : p === w2 ? place(p, { row: 2, col: anchor.col + 2 }) : p)),
    };
    const pieces = (["t", "b", "s", "a"] as const).map((id, i) => ({
      unit: { id, name: ["Rocky", "Bulky", "Stony", "Archie"][i], ranged: id === "a", ability: null } as unknown as UnitView,
      items: [] as unknown as BoardPiece["items"],
    }));
    const guide = guidedLayout({ pieces, layout: apart });
    expect(guide.steps[0].line).toMatch(/(Bulky|Stony) waits two rows back, behind it, and (Stony|Bulky) waits two rows back on the far side, so Rocky stays the nearest target, and they join the fight fresh\.$/);
    expect(spotProblems({ pieces, layout: apart })).toEqual([]);
    // The old wording, which put both behind the anchor, is caught.
    const wrong = guide.steps[0].line.replace(/(\w+) waits two rows back, behind it, and (\w+) waits two rows back on the far side, so Rocky stays the nearest target, and they join/, "$1 and $2 wait two rows back, behind it, so Rocky stays the nearest target, and join");
    expect(spotProblems({ pieces, layout: apart }, [wrong, guide.steps[1].line, guide.steps[2].line])).toHaveLength(1);
  });
});
