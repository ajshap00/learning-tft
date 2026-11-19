import { describe, expect, it } from "vitest";
import { getExampleBoards, getRecommendedBoards } from "@/lib/boards";
import { toBoardDetail } from "@/lib/boards/detail";
import { unitEffects } from "@/lib/boards/derive";
import { checkLayout, LAYOUT_ROWS } from "@/lib/boards/positioning";
import { EARLY_FINISHED_MAX, isReroll, MID_LEVEL, SENTENCE_WORDS, stageBoards, stageSentence, type StageBoard } from "@/lib/boards/stage-boards";
import { clauseFacts } from "@/lib/boards/tips";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { levelHeldIn, STAGE_OF_LABEL, walkOf } from "./helpers/walk-check";

/*
 * The Boards panel's Early / Mid / Late boards (lib/boards/stage-boards), over
 * every saved board. Where a check can be read from the board's own "How to
 * play it" card it is read there (tests/helpers/walk-check, the card's
 * sentence facts), not from the example boards the stage boards are built on.
 */

const setNumber = currentSetNumber();
const catalog = getCatalog(getSetLookup(setNumber)!);
const views = getRecommendedBoards(setNumber)!.boards;
const examples = getExampleBoards(setNumber);
const all = views.map((view) => {
  const example = examples.find((e) => e.id === view.id)!;
  return { view, example, stages: example ? stageBoards({ view, example, catalog }) : null };
});
const ids = (s: StageBoard) => s.units.map((u) => u.unit.id);
const slots = (s: StageBoard) => s.units.reduce((n, u) => n + unitEffects(u.unit, catalog.traits).slots, 0);
/** Units the card's Stages 1-2 add, and the unit it says holds items early (the "holds items until you find" line), read from the card. */
function cardOpening(view: (typeof views)[number]) {
  const walk = walkOf(view)!;
  const opener = new Set(walk.events.filter((e) => e.kind === "in" && e.stage === 0).map((e) => e.id));
  const early = view.steps.filter((s) => STAGE_OF_LABEL[s.label] === 0).flatMap((s) => s.sentences.flatMap((l) => clauseFacts(l)).flat());
  const holder = early.find((f) => f.kind === "holds");
  return { opener, holder: holder?.kind === "holds" ? holder.id : null };
}

const of = (stages: StageBoard[] | null, id: StageBoard["stage"]) => stages?.find((s) => s.stage === id);
const look = (s: { units: StageBoard["units"] }) => JSON.stringify(s.units.map((u) => [u.unit.id, u.stars, u.items.map((i) => i.id)]).sort());

describe("stage boards over every saved board", () => {
  it("every board ends on Late; Early shows only with an opener, Mid only when it is not the finished board; no check fails", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const { view, stages } of all) {
      const ids = stages!.map((s) => s.stage);
      expect(ids[ids.length - 1], view.id).toBe("late");
      expect(ids.includes("early"), `${view.id}: early tab`).toBe(cardOpening(view).opener.size > 0);
      for (const s of stages!) expect(s.problems, `${view.id} ${s.stage}`).toEqual([]);
    }
    // Owner rule (2026-11-18): no empty early board; a mid board that is the finished board gets no tab.
    expect(all.filter((b) => !of(b.stages, "early")).map((b) => b.view.id).sort()).toEqual(["da-18-aphelios-4", "da-18-ezreal-2", "da-18-hecarim", "da-18-morgana-2", "da-18-tristana-2", "da-18-zyra-2"]);
    expect(all.filter((b) => !of(b.stages, "mid")).map((b) => b.view.id)).toEqual(["da-18-tristana-2"]);
  });

  it("each stage board fits its level (a two-space unit counts 2) and shows the level the card or its units say", () => {
    for (const { view, stages } of all) {
      for (const s of stages!) expect(slots(s), `${view.id} ${s.stage}`).toBeLessThanOrEqual(s.level);
      const walk = walkOf(view)!;
      const early = of(stages, "early");
      // The level the card reaches by the end of stage 2 (Level to 5 around 2-5).
      if (early) expect(early.level, `${view.id}: early level`).toBe(Math.max(4, ...walk.levels.filter((l) => l.stage === 0).map((l) => l.level)));
      const mid = of(stages, "mid");
      if (mid && isReroll(view)) expect(mid.level, view.id).toBe(view.tipInput.rollLevel);
      // A mid board the walk cannot fill shows the level its units fill.
      else if (mid) expect(mid.level, view.id).toBe(Math.min(mid.walkLevel, Math.max(4, slots(mid))));
      if (mid && !isReroll(view)) expect([6, MID_LEVEL], view.id).toContain(mid.walkLevel);
      expect(of(stages, "late")!.level, view.id).toBe(view.level);
    }
  });

  it("early units come from the card's Stages 1-2, the unit it says holds items early holds them, and nobody holds more than two finished items", () => {
    for (const { view, stages } of all) {
      const { opener, holder } = cardOpening(view);
      const early = of(stages, "early");
      if (!early) continue;
      for (const id of ids(early)) expect(opener.has(id), `${view.id}: ${id} is not in the card's opener`).toBe(true);
      if (holder) expect(early.units.find((u) => u.unit.id === holder)?.items.length ?? 0, `${view.id}: ${holder} holds the early items`).toBeGreaterThan(0);
      for (const u of early.units) expect(u.items.filter((i) => !i.isComponent).length, `${view.id}: ${u.unit.id} at stage 2`).toBeLessThanOrEqual(EARLY_FINISHED_MAX);
    }
  });

  it("the late board is the finished board as the panel draws it", () => {
    for (const { view, stages } of all) {
      const late = of(stages, "late")!;
      expect(ids(late), view.id).toEqual(view.pieces.map((p) => p.unit.id));
      expect(late.units.map((u) => u.stars), view.id).toEqual(view.pieces.map((p) => p.stars ?? 1));
      expect(late.units.map((u) => u.items.map((i) => i.id)), view.id).toEqual(view.pieces.map((p) => p.items.map((i) => i.id)));
      expect(late.units.map((u) => u.hex), view.id).toEqual(view.layout.placements.map((p) => p.hexes[0]));
    }
  });

  it("every unit on the mid board is an opener unit or a finished-board unit, and the mid board is its own", () => {
    for (const { view, stages } of all) {
      const { opener } = cardOpening(view);
      const mid = of(stages, "mid");
      if (!mid) continue;
      const finals = new Set(view.pieces.map((p) => p.unit.id));
      for (const id of ids(mid)) expect(opener.has(id) || finals.has(id), `${view.id}: ${id}`).toBe(true);
      const early = of(stages, "early");
      if (early) expect(look(mid), `${view.id}: mid repeats early`).not.toBe(look(early));
      expect(look(mid), `${view.id}: mid repeats late`).not.toBe(look(of(stages, "late")!));
    }
  });

  it("the mid board stands where the card holds the level it was read at", () => {
    for (const { view, stages } of all) {
      const mid = of(stages, "mid");
      if (mid) expect(levelHeldIn(walkOf(view)!, mid.walkLevel, mid.walkStage), `${view.id}: level ${mid.walkLevel} in walk stage ${mid.walkStage}`).toBe(true);
    }
  });

  it("the carry holds items once on the mid board; before that the card's early holder keeps them", () => {
    for (const { view, example, stages } of all) {
      const { holder } = cardOpening(view);
      const mid = of(stages, "mid");
      if (!mid) continue;
      const carry = mid.units.find((u) => u.unit.id === example.carryId);
      if (carry) expect(carry.items.length, `${view.id}: the carry holds items on the mid board`).toBeGreaterThan(0);
      else if (holder) expect(mid.units.find((u) => u.unit.id === holder)?.items.length ?? 0, `${view.id}: ${holder} keeps the items on the mid board`).toBeGreaterThan(0);
    }
  });

  it("a reroll board's mid board has its carry 2-star (or as saved, when saved lower), going for 3", () => {
    for (const { view, example, stages } of all.filter((b) => isReroll(b.view))) {
      const mid = of(stages, "mid");
      if (!mid) continue;
      const carry = mid.units.find((u) => u.unit.id === example.carryId);
      expect(carry, `${view.id}: the carry is on the mid board`).toBeTruthy();
      expect(carry!.stars, view.id).toBe(Math.min(2, view.pieces.find((p) => p.unit.id === example.carryId)?.stars ?? 1));
    }
  });

  it("every stage passes the positioning validator, on spots of its own", () => {
    for (const { view, stages } of all) {
      for (const s of stages!) {
        expect(checkLayout(s.layoutUnits, s.layout, s.level), `${view.id} ${s.stage}`).toEqual([]);
        expect(new Set(s.units.map((u) => `${u.hex.row}-${u.hex.col}`)).size, `${view.id} ${s.stage}`).toBe(s.units.length);
        const carry = s.units.find((u) => u.role === "carry");
        if (carry && s.layout.placements.find((p) => p.unitId === carry.unit.id)?.reason !== "FRONT_CARRY") expect(carry.hex.row, `${view.id} ${s.stage}`).not.toBe(LAYOUT_ROWS.front);
      }
    }
  });

  it("each stage says what changed in one plain sentence: no round numbers, about 20 words at most", () => {
    for (const { view, stages } of all) {
      for (const s of stages!) {
        expect(s.sentence, `${view.id} ${s.stage}`).not.toMatch(/\d-\d/);
        expect(s.sentence.split(/\s+/).length, `${view.id} ${s.stage}: ${s.sentence}`).toBeLessThanOrEqual(SENTENCE_WORDS);
        expect(s.sentence, `${view.id} ${s.stage}`).not.toMatch(/undefined|null|NaN|item parts|back corner|[A-Z]{2,}_/);
        expect(s.sentence, `${view.id} ${s.stage}`).toMatch(/^[A-Z].*\.$/);
      }
    }
  });

  it("marks new units and the units sold since the stage before", () => {
    for (const { view, stages } of all) {
      stages!.forEach((s, i) => {
        const before = i > 0 ? new Set(ids(stages![i - 1])) : null;
        for (const u of s.units) expect(u.isNew, `${view.id} ${s.stage} ${u.unit.id}`).toBe(before !== null && !before.has(u.unit.id));
        if (before) expect(s.changesFromPrevious.removed.sort(), `${view.id} ${s.stage}`).toEqual([...before].filter((id) => !ids(s).includes(id)).sort());
      });
    }
  });
});

describe("the panel's stage data", () => {
  it("sends each unit once and every reference resolves", () => {
    for (const { view, example } of all) {
      const d = toBoardDetail(view, example, catalog);
      expect(d.stages?.map((s) => s.stage), view.id).toEqual(stageBoards({ view, example, catalog })!.map((s) => s.stage));
      const roster = [...d.pieces.map((p) => p.unit.id), ...d.stageUnits.map((u) => u.id)];
      expect(new Set(d.stageUnits.map((u) => u.id)).size, view.id).toBe(d.stageUnits.length);
      const items = new Set([...d.pieces.flatMap((p) => p.items.map((i) => i.id)), ...d.stageItems.map((i) => i.id)]);
      for (const s of d.stages!) for (const u of s.units) for (const i of u.items ?? []) expect(items.has(i), `${view.id}: item ${i}`).toBe(true);
      for (const u of d.stageUnits) expect(d.pieces.some((p) => p.unit.id === u.id), view.id).toBe(false);
      for (const s of d.stages!) for (const u of s.units.map((x) => x.ref)) expect(roster[u], view.id).toBeTruthy();
      // Spots and words only: nothing of the rules behind them, and no unit sent in full twice.
      expect(JSON.stringify(d.stages), view.id).not.toMatch(/"(reason|layout|layoutUnits|problems|neighbor|members|unit)"\s*:/);
    }
  });

  it("has no stage boards without an example board", () => {
    expect(toBoardDetail(views[0]).stages).toBeNull();
  });
});

describe("stage sentences", () => {
  const base = { holderId: null, carryId: "c", level: 7, reroll: false, rolling: [], carryName: "Carry", changes: { added: [], removed: [], itemsTo: null } };
  const unit = (id: string, name: string, extra: Partial<StageBoard["units"][number]> = {}) =>
    ({ unit: { id, name }, stars: 1, items: [], hex: { row: 3, col: 0 }, slots: 1, role: null, isNew: false, ...extra }) as unknown as StageBoard["units"][number];
  const layout = { placements: [], carryId: null, tankId: null, side: "left", formation: { front: "wall", carrySpot: "corner", backline: null, why: "default", anchorId: null } } as unknown as StageBoard["layout"];

  it("names the opener and who holds the items", () => {
    const units = [unit("h", "Holder", { items: [{ id: "i" } as never] }), unit("a", "Able")];
    expect(stageSentence({ ...base, stage: "early", units, holderId: "h", layout })).toBe("Play Holder and Able while you save. Holder holds the carry's items for now.");
    expect(stageSentence({ ...base, stage: "early", units, layout })).toBe("Play Holder and Able while you save.");
  });

  it("counts new units when naming them would run long, and keeps the holder until the carry arrives", () => {
    const names = ["Ab", "Bc", "Cd", "De", "Ef", "Fg"];
    const units = [unit("h", "Holder", { items: [{ id: "i" } as never] }), ...names.map((n) => unit(n, n, { isNew: true }))];
    expect(stageSentence({ ...base, stage: "mid", units, holderId: "h", changes: { added: names, removed: [], itemsTo: null }, layout })).toBe(
      "Add six units from the finished board. Holder keeps the items until you find Carry.",
    );
    expect(stageSentence({ ...base, stage: "mid", units: [unit("c", "Carry", { isNew: true })], changes: { added: ["c"], removed: [], itemsTo: "c" }, layout })).toBe(
      "Add Carry for a stronger board, and move the items to Carry.",
    );
  });

  it("tells a reroll board to stay and roll", () => {
    const units = [unit("c", "Carry"), unit("b", "Buddy", { isNew: true })];
    expect(stageSentence({ ...base, stage: "mid", reroll: true, level: 6, rolling: ["c"], units, changes: { added: ["b"], removed: [], itemsTo: null }, layout })).toBe(
      "Add Buddy, then stay at level 6 and roll for 3-star Carry.",
    );
  });
});
