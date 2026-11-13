import { describe, expect, it } from "vitest";
import { HEALTH_BANDS } from "@/config/quiz";
import { TRACK_IDS, getLessons, getTrack, type Lesson } from "@/lib/lessons";
import { CHECK_ORDER, openingBoard, openingVerdict, type OpeningCheck } from "@/lib/lessons/opening-check";
import { MOVES, allSituations, decide, isClearCut, situationKey, whatWouldChange, type Situation } from "@/lib/lessons/spend-or-save";
import {
  CHECKLIST,
  EXAMPLE_BOARD_TICKS,
  allBuilds,
  baseline,
  damageTakenMultiplier,
  effectiveHealth,
  toughParts,
  toughness,
} from "@/lib/lessons/team-strength";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

const catalog = getCatalog(getSetLookup(currentSetNumber())!);

function allText(lesson: Lesson): string {
  return [
    lesson.title,
    lesson.subtitle,
    lesson.goal,
    lesson.visualAlt,
    lesson.pictureTask,
    ...lesson.sections.flatMap((s) => [s.heading, ...s.lines]),
    ...(lesson.terms ?? []).flatMap((t) => [t.term, t.meaning]),
    ...lesson.inGame,
    lesson.mistake ?? "",
    ...lesson.checks.flatMap((c) => [c.question, ...c.options.map((o) => o.text), c.explanation]),
  ].join(" ");
}

describe("decisions track", () => {
  const lessons = getLessons("decisions");

  it("is the third track, with three lessons in order and new pictures", () => {
    expect(TRACK_IDS).toEqual(["quick-start", "next-steps", "decisions"]);
    expect(getTrack("decisions").title).toBe("Make better decisions");
    expect(lessons.map((l) => l.id)).toEqual(["spend-or-save", "team-strength", "your-opening"]);
    expect(lessons.map((l) => l.order)).toEqual([1, 2, 3]);
    expect(lessons.map((l) => l.visual)).toEqual(["spend-or-save", "team-strength", "opening-check"]);
  });

  it("each lesson has 4 to 6 sections, 3 to 5 tips, a mistake, terms and exactly 3 checks", () => {
    for (const lesson of lessons) {
      expect(lesson.sections.length, lesson.id).toBeGreaterThanOrEqual(4);
      expect(lesson.sections.length, lesson.id).toBeLessThanOrEqual(6);
      expect(lesson.inGame.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.inGame.length, lesson.id).toBeLessThanOrEqual(5);
      expect(lesson.mistake, lesson.id).toBeTruthy();
      expect(lesson.terms?.length, lesson.id).toBeGreaterThan(0);
      expect(lesson.checks, lesson.id).toHaveLength(3);
    }
  });

  it("never states the teaching health bands as numbers, or calls anything a rank", () => {
    for (const lesson of lessons) {
      const text = allText(lesson);
      expect(text, lesson.id).not.toMatch(/\b(rank|mmr|elo)\b/i);
      expect(text, lesson.id).not.toContain(`${HEALTH_BANDS.high} health`);
      expect(text, lesson.id).not.toContain(`${HEALTH_BANDS.low} health`);
      expect(text, lesson.id).not.toMatch(/\{\{|\}\}/);
    }
  });
});

describe("spend-or-save decision table", () => {
  const all = allSituations();
  const find = (patch: Partial<Situation>) => all.filter((s) => Object.entries(patch).every(([k, v]) => s[k as keyof Situation] === v));

  it("covers every combination once and gives exactly one known move each", () => {
    expect(all).toHaveLength(3 * 2 * 2 * 2 * 2);
    expect(new Set(all.map(situationKey)).size).toBe(all.length);
    for (const s of all) {
      const { move, reason } = decide(s);
      expect(MOVES).toContain(move);
      expect(reason.length).toBeGreaterThan(20);
    }
  });

  it("low health never holds", () => {
    for (const s of find({ health: "low" })) expect(decide(s).move, situationKey(s)).not.toBe("hold");
  });

  it("low health with a lot of gold and nothing but pairs rolls; with a weak bench it levels and rolls", () => {
    for (const s of find({ health: "low", gold: "lot", pairs: true, unitReady: false })) expect(decide(s).move).toBe("roll");
    for (const s of find({ health: "low", gold: "lot", pairs: false })) expect(decide(s).move).toBe("level-roll");
  });

  it("medium health rolls with pairs, levels with a unit waiting, otherwise waits for pairs", () => {
    for (const s of find({ health: "medium", pairs: true })) expect(["roll", "level-roll"]).toContain(decide(s).move);
    for (const s of find({ health: "medium", pairs: false, unitReady: true })) expect(decide(s).move).toBe("level");
    for (const s of find({ health: "medium", pairs: false, unitReady: false })) expect(decide(s).move).toBe("hold");
  });

  it("level and roll needs a lot of gold, and never comes with high health", () => {
    for (const s of all.filter((s) => decide(s).move === "level-roll")) {
      expect(s.gold, situationKey(s)).toBe("lot");
      expect(s.health, situationKey(s)).not.toBe("high");
    }
  });

  it("high health holds unless it keeps a win streak or spends spare gold on a waiting unit", () => {
    for (const s of find({ health: "high", winStreak: false })) {
      expect(decide(s).move, situationKey(s)).toBe(s.unitReady && s.gold === "lot" ? "level" : "hold");
    }
    for (const s of find({ health: "high", winStreak: true })) {
      // The lesson: spend to keep the streak, but rolling works best with pairs and levelling needs a unit to add.
      const expected = s.unitReady ? "level" : s.pairs || s.gold === "lot" ? "roll" : "hold";
      expect(decide(s).move, situationKey(s)).toBe(expected);
    }
  });

  it("high health on a win streak with no unit waiting rolls for pairs, rolls spare gold, or holds", () => {
    expect(decide({ health: "high", winStreak: true, unitReady: false, pairs: true, gold: "little" }).move).toBe("roll");
    expect(decide({ health: "high", winStreak: true, unitReady: false, pairs: false, gold: "lot" }).move).toBe("roll");
    expect(decide({ health: "high", winStreak: true, unitReady: false, pairs: false, gold: "little" }).move).toBe("hold");
  });

  it("the quiz uses only clear-cut moments: pairs plus a waiting unit only when the answer is level and roll", () => {
    const clear = all.filter(isClearCut);
    expect(clear.length).toBeGreaterThan(all.length / 2);
    for (const s of all.filter((s) => s.pairs && s.unitReady)) {
      expect(isClearCut(s), situationKey(s)).toBe(decide(s).move === "level-roll");
    }
    expect(all.filter((s) => !(s.pairs && s.unitReady)).every(isClearCut)).toBe(true);
  });

  it("never levels with nothing to add unless health is low or a streak is on the line", () => {
    for (const s of all.filter((s) => decide(s).move === "level" && !s.unitReady)) {
      expect(s.health === "low" || s.winStreak, situationKey(s)).toBe(true);
    }
  });

  it("what-would-change names a change that really gives another move", () => {
    for (const s of all) {
      const change = whatWouldChange(s);
      if (change) expect(change.move).not.toBe(decide(s).move);
    }
    expect(all.filter((s) => whatWouldChange(s) !== null).length).toBeGreaterThan(all.length * 0.9);
  });
});

describe("team strength: mix beats stack", () => {
  const builds = allBuilds();
  const key = (b: string[]) => [...b].sort().join("+");

  it("uses the game's damage-reduction rule", () => {
    expect(damageTakenMultiplier(0)).toBe(1);
    expect(damageTakenMultiplier(100)).toBe(0.5);
    expect(effectiveHealth(1000, 100)).toBe(2000);
  });

  it("lists every way to fill three slots", () => {
    expect(builds).toHaveLength(10);
    expect(new Set(builds.map(key)).size).toBe(10);
  });

  it("three health items are not the best against either damage type", () => {
    const stack = toughness(["health", "health", "health"]);
    expect(Math.max(...builds.map((b) => toughness(b).vsAttack))).toBeGreaterThan(stack.vsAttack);
    expect(Math.max(...builds.map((b) => toughness(b).vsMagic))).toBeGreaterThan(stack.vsMagic);
  });

  it("one of each kind gives the best weaker bar, and beats any stack of one kind", () => {
    const mix = toughness(["health", "armor", "magicResist"]);
    for (const b of builds) {
      if (key(b) === key(["health", "armor", "magicResist"])) continue;
      expect(toughness(b).worst, key(b)).toBeLessThan(mix.worst);
    }
  });

  it("picks one item part per kind from the catalogue by saved stats", () => {
    const parts = toughParts(catalog.components)!;
    expect(parts).not.toBeNull();
    expect(parts.health.statWords).toEqual(["health"]);
    expect(parts.armor.statWords).toEqual(["armor"]);
    expect(parts.magicResist.statWords).toEqual(["magic resist"]);
    expect(toughParts([])).toBeNull();
  });

  it("the checklist's baseline needs every box that is not optional", () => {
    const needed = CHECKLIST.filter((c) => !c.optional).map((c) => c.id);
    expect(baseline(new Set(needed)).met).toBe(true);
    expect(baseline(new Set(EXAMPLE_BOARD_TICKS)).met).toBe(false);
    expect(baseline(new Set(needed.slice(1))).missing.map((m) => m.id)).toEqual([needed[0]]);
    expect(CHECKLIST.some((c) => c.kind === "yes-no") && CHECKLIST.some((c) => c.kind === "scale")).toBe(true);
  });
});

describe("opening check", () => {
  const every = (): OpeningCheck[] => {
    const out: OpeningCheck[] = [];
    for (let n = 0; n < 16; n++) {
      out.push({ itemOnUpgrade: !!(n & 1), upgrades: !!(n & 2), strongAugment: !!(n & 4), scouted: !!(n & 8) });
    }
    return out;
  };

  it("the halfway reason does not name a box that may already be ticked", () => {
    const v = openingVerdict({ itemOnUpgrade: true, upgrades: true, strongAugment: false, scouted: false });
    expect(v.plan).toBe("save");
    expect(v.reason).not.toMatch(/once an item lands/);
    expect(v.reason).toMatch(/scouting/);
  });

  it("plays for wins only with three or more boxes ticked, scouting among them", () => {
    for (const c of every()) {
      const v = openingVerdict(c);
      const met = CHECK_ORDER.filter((k) => c[k]).length;
      expect(v.met).toBe(met);
      expect(v.plan).toBe(c.scouted && met >= 3 ? "play-for-wins" : "save");
      expect(v.reason.length).toBeGreaterThan(20);
    }
  });

  it("all four ticked plays for wins; the loss-streak opening saves", () => {
    expect(openingVerdict({ itemOnUpgrade: true, upgrades: true, strongAugment: true, scouted: true }).plan).toBe("play-for-wins");
    expect(openingVerdict({ itemOnUpgrade: false, upgrades: false, strongAugment: false, scouted: true }).plan).toBe("save");
  });

  it("draws the opening on its spaces: the item on the 2-star holder, three 2-stars with upgrades", () => {
    const units = catalog.units.filter((u) => u.cost <= 2);
    const melee = units.filter((u) => !u.ranged);
    const ranged = units.filter((u) => u.ranged);
    const pieces = [
      { unit: melee[0], row: 0, col: 3 },
      { unit: ranged[0], row: 3, col: 0 },
      { unit: ranged[1], row: 3, col: 1 },
      { unit: melee[1], row: 0, col: 2 },
    ];
    const none = { itemOnUpgrade: false, upgrades: false, strongAugment: false, scouted: false };
    const off = openingBoard(pieces, ranged[1].id, none);
    expect(off).toHaveLength(pieces.length);
    expect(off.every((p) => p.stars === 1 && !p.holdsItem)).toBe(true);
    off.forEach((p, i) => expect([p.row, p.col]).toEqual([pieces[i].row, pieces[i].col]));
    const item = openingBoard(pieces, ranged[1].id, { ...none, itemOnUpgrade: true });
    const holder = item.filter((p) => p.holdsItem);
    expect(holder.map((p) => p.unit.id)).toEqual([ranged[1].id]);
    expect(holder[0].stars).toBe(2);
    // Without a named holder, the first ranged unit holds it.
    expect(openingBoard(pieces, null, { ...none, itemOnUpgrade: true }).find((p) => p.holdsItem)?.unit.id).toBe(ranged[0].id);
    const up = openingBoard(pieces, ranged[1].id, { ...none, upgrades: true });
    expect(up.filter((p) => p.stars === 2)).toHaveLength(3);
  });
});
