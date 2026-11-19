import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { HEALTH_BANDS } from "@/config/quiz";
import { fightsBefore, healthRange } from "@/lib/game/player-damage";
import { getLessons, getTrack, lessonValues, validateLesson, type Lesson } from "@/lib/lessons";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import { figureText } from "@/lib/lessons/figures";
import { resolveScene, sceneBoard, sceneFacts } from "@/lib/lessons/scenario-scene";
import { SCENE_CLAIMS, seenOf } from "@/lib/lessons/scene-claims";
import { BAND_MARGIN, SITUATIONS_VISUAL, bandOf, scenarioText, scenarioValues } from "@/lib/lessons/scenarios";
import { readFileSync } from "node:fs";
import type { LessonScenario } from "@/lib/lessons/scenarios";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

/** The Advanced lessons built around worked situations (lib/lessons/scenarios). */
const ADVANCED_IDS = [
  "roll-down-or-save",
  "streak-or-stabilise",
  "transitions-and-holders",
  "item-calls",
  "contested-boards",
  "augments-in-context",
  "late-game-cap-out",
];

const advanced = getLessons("decisions").filter((l) => l.visual === SITUATIONS_VISUAL);
const catalog = getCatalog(getSetLookup(currentSetNumber())!);
const names = [...catalog.units, ...catalog.traits, ...catalog.components, ...catalog.recipes].map((x) => x.name).filter((n) => n.length >= 3);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function allText(lesson: Lesson): string[] {
  return [
    lesson.title,
    lesson.subtitle,
    lesson.goal,
    lesson.pictureTask,
    ...lesson.sections.flatMap((s) => [s.heading, ...s.lines, ...figureText(s.figure)]),
    ...(lesson.terms ?? []).flatMap((t) => [t.term, t.meaning]),
    ...lesson.inGame,
    lesson.mistake ?? "",
    ...(lesson.recap ?? []),
    ...lesson.checks.flatMap((c) => [c.question, ...c.options.map((o) => o.text), c.explanation, ...Object.values(c.optionNotes ?? {})]),
    ...(lesson.scenarios ?? []).flatMap(scenarioText),
  ];
}

describe("advanced lessons with worked situations", () => {
  it("are the decisions lessons after the first three, in the planned order", () => {
    expect(advanced.map((l) => l.id)).toEqual(ADVANCED_IDS);
    expect(getLessons("decisions").slice(3).map((l) => l.id)).toEqual(ADVANCED_IDS);
  });

  it("name the lessons they build on, and every one exists", () => {
    const known = new Set(["quick-start", "next-steps", "decisions"].flatMap((t) => getLessons(t as "decisions").map((l) => l.id)));
    for (const lesson of advanced) {
      expect(lesson.buildsOn?.length, lesson.id).toBeGreaterThan(0);
      for (const id of lesson.buildsOn ?? []) expect(known.has(id), `${lesson.id} builds on ${id}`).toBe(true);
    }
  });

  it("carry 2 or 3 situations, each with 3 options and one best", () => {
    for (const lesson of advanced) {
      expect(lesson.scenarios!.length, lesson.id).toBeGreaterThanOrEqual(2);
      for (const s of lesson.scenarios!) {
        expect(s.options).toHaveLength(3);
        expect(s.options.filter((o) => o.id === s.bestOptionId)).toHaveLength(1);
      }
    }
  });

  it("never name a unit, trait or item in their text (the pictures pick those from set data)", () => {
    for (const lesson of advanced) {
      for (const text of allText(lesson)) {
        for (const name of names) expect(new RegExp(`\\b${escape(name)}\\b`).test(text), `${lesson.id}: "${text}" names ${name}`).toBe(false);
      }
    }
  });

  it("never call anything a rank, never type a health band's edge, never write 'N gold' for a unit, and stop at level 10", () => {
    for (const lesson of advanced) {
      for (const text of allText(lesson)) {
        expect(text, lesson.id).not.toMatch(/\b(rank|mmr|elo|ladder)\b/i);
        expect(text, lesson.id).not.toContain(`${HEALTH_BANDS.high} health`);
        expect(text, lesson.id).not.toContain(`${HEALTH_BANDS.low} health`);
        expect(text, lesson.id).not.toMatch(/\b\d gold unit/i);
        expect(text, lesson.id).not.toMatch(/level 1[1-9]/i);
        expect(text, lesson.id).not.toMatch(/\{\{|\}\}/);
      }
    }
  });

  it("keep stage 2 health reachable: no more lost than the losses in its results could cost (unlisted stage 2 fights count as wins)", () => {
    // The damage rules' worst case per lost fight: lib/game/player-damage healthRange; every round's health: tests/content-health.test.ts.
    for (const lesson of advanced) {
      for (const s of lesson.scenarios!) {
        if (!s.state.stage.startsWith("2-")) continue;
        const fights = fightsBefore(s.state.stage).length;
        expect(s.state.health, `${lesson.id}/${s.id}`).toBeGreaterThanOrEqual(healthRange(s.state.stage, (s.state.results ?? "").padStart(fights, "W")).min);
      }
    }
  });

  it("keep each situation's health clearly inside one band", () => {
    for (const lesson of advanced) {
      for (const s of lesson.scenarios!) {
        for (const edge of [HEALTH_BANDS.high, HEALTH_BANDS.low]) expect(Math.abs(s.state.health - edge), `${lesson.id}/${s.id}`).toBeGreaterThanOrEqual(BAND_MARGIN);
      }
    }
  });

  it("draw every situation's board: a saved board's units filling exactly the level, at that stage", () => {
    for (const lesson of advanced) {
      for (const s of lesson.scenarios!) {
        const view = resolveScene(s.scene, s.state);
        expect(view, `${lesson.id}/${s.id}`).not.toBeNull();
        expect(view!.pieces, `${lesson.id}/${s.id}`).toHaveLength(s.state.level);
        expect(view!.bench, `${lesson.id}/${s.id}`).toHaveLength(rules.benchSize);
        expect(view!.alt, `${lesson.id}/${s.id}`).toMatch(/^Picture of the game: /);
        const board = sceneBoard(s.scene, s.state)!;
        const carry = board.final.pieces.find((p) => p.unit.id === board.carryId)!;
        if (s.scene.carryCost) expect(carry.unit.cost, `${lesson.id}/${s.id}`).toBe(s.scene.carryCost);
      }
    }
  });

  it("label a situation with extras as a made-up moment", () => {
    for (const lesson of advanced) {
      for (const s of lesson.scenarios!) {
        const view = resolveScene(s.scene, s.state)!;
        if (s.scene.pairs || s.scene.waiting || s.scene.parts) expect(view.label, `${lesson.id}/${s.id}`).toContain("made-up moment");
      }
    }
  });

  it("resolve every walkthrough figure", () => {
    for (const lesson of advanced) for (const s of lesson.scenarios!) if (s.figure) expect(resolveFigure(s.figure), `${lesson.id}/${s.id}`).not.toBeNull();
  });

  it("give each situation numbers that never clash with the lesson-wide placeholders", () => {
    const global = new Set(Object.keys(lessonValues()));
    const keys = Object.keys(scenarioValues({ stage: "4-2", health: 50, gold: 35, level: 7, results: "WWW", copies: { mine: 3, seen: 2 } }, 3));
    for (const key of keys) expect(global.has(key), key).toBe(false);
  });
});

describe("situation numbers come from data/rules.json", () => {
  it("works out interest, levelling and loss damage from the moment", () => {
    const v = scenarioValues({ stage: "4-1", health: 47, gold: 64, level: 7, xp: 24 });
    expect(v.interest).toBe(rules.maxInterest);
    expect(v.spareGold).toBe(64 - rules.maxInterestGold);
    expect(v.xpToNext).toBe(rules.xpToLevel8);
    expect(v.levelGold).toBe(Math.ceil((rules.xpToLevel8 - 24) / rules.xpPerBuy) * rules.xpCost);
    expect(v.rollsAfterLevel).toBe(Math.floor((64 - v.levelGold) / rules.rerollCost));
    expect(v.lossWith3).toBe(rules.playerDamageBaseByStage[3] + 3 * rules.playerDamagePerUnit);
  });

  it("counts the pool from the carry's cost", () => {
    const v = scenarioValues({ stage: "3-2", health: 64, gold: 40, level: 6, copies: { mine: 4, seen: 5 } }, 3);
    expect(v.pool).toBe(rules.poolCopiesCost3);
    expect(v.poolLeft).toBe(rules.poolCopiesCost3 - 9);
    expect(v.toThreeStar).toBe(rules.copiesForThreeStar - 4);
  });

  it("reads streaks and bands the way the lessons teach them", () => {
    expect(sceneFacts({ stage: "3-2", health: 80, gold: 10, level: 6, results: "LWWWW" }).streak).toEqual({ kind: "win", length: 4 });
    expect(sceneFacts({ stage: "3-2", health: 80, gold: 10, level: 6, results: "WLW" }).streak).toEqual({ kind: "mixed", length: 1 });
    expect(bandOf(HEALTH_BANDS.high)).toBe("high");
    expect(bandOf(HEALTH_BANDS.low)).toBe("low");
    expect(bandOf(Math.round((HEALTH_BANDS.high + HEALTH_BANDS.low) / 2))).toBe("medium");
  });
});

describe("the loader checks situations", () => {
  const base = {
    id: "x",
    track: "decisions",
    order: 99,
    title: "A test lesson here",
    subtitle: "A subtitle.",
    icon: "crown",
    goal: "do a thing.",
    visual: SITUATIONS_VISUAL,
    visualAlt: "Alt.",
    pictureTask: "Pick one.",
    sections: [
      { heading: "One", lines: ["A line.", "Another line."] },
      { heading: "Two", lines: ["A line.", "Another line."] },
    ],
    inGame: ["A tip."],
    checks: [{ question: "Q?", options: [{ id: "a", text: "A" }, { id: "b", text: "B" }], correctOptionId: "a", explanation: "E." }],
  };
  const scenario = {
    id: "one",
    title: "A moment",
    setup: ["It is a moment.", "You hold {{spareGold}} spare gold."],
    state: { stage: "4-2", health: 50, gold: 56, level: 8 },
    scene: { plan: "fast-level" },
    question: "What now?",
    options: [
      { id: "a", text: "A", risk: "Risk A." },
      { id: "b", text: "B", risk: "Risk B." },
      { id: "c", text: "C", risk: "Risk C." },
    ],
    bestOptionId: "a",
    matters: ["One.", "Two."],
    why: ["One.", "Two."],
    changes: [
      { if: "With more", then: "Then this." },
      { if: "With less", then: "Then that." },
    ],
  };
  const values = lessonValues();
  const load = (patch: Record<string, unknown>, s: Record<string, unknown> = {}) =>
    validateLesson({ ...base, ...patch, scenarios: [{ ...scenario, ...s }, { ...scenario, id: "two", ...s }] }, values);

  it("accepts a good situation and fills its own numbers", () => {
    const lesson = load({});
    expect(lesson.scenarios![0].setup[1]).toBe(`You hold ${56 - rules.maxInterestGold} spare gold.`);
  });

  it("rejects moments the game does not have or that read two ways", () => {
    expect(() => load({}, { state: { stage: "4-4", health: 50, gold: 10, level: 8 } })).toThrow(/carousel or monster/);
    expect(() => load({}, { state: { stage: "4-2", health: HEALTH_BANDS.high - 1, gold: 10, level: 8 } })).toThrow(/band/);
    expect(() => load({}, { state: { stage: "4-2", health: 50, gold: 10, level: rules.maxLevel + 1 } })).toThrow(/level/);
    expect(() => load({}, { bestOptionId: "z" })).toThrow(/not one of the options/);
    expect(() => load({}, { scene: { plan: "fast-level", pairs: 9 } })).toThrow(/pairs/);
    expect(() => load({ visual: "health-bars" })).toThrow(/go only with/);
  });

  it("keeps the track levels in course order", () => {
    expect(["quick-start", "next-steps", "decisions"].map((t) => getTrack(t as "decisions").level)).toEqual(["Fundamentals", "Intermediate", "Advanced"]);
    expect(getTrack("decisions").needs).toMatch(/Fundamentals and Intermediate/);
  });
});

/**
 * What each situation's words say about its picture, checked against the
 * board the scene actually draws, so a refresh of the saved boards that makes
 * the words untrue fails here instead of shipping.
 */
describe("situation words match their pictures", () => {
  const seen = (s: LessonScenario) => seenOf(sceneBoard(s.scene, s.state)!, resolveScene(s.scene, s.state)!, s.state);
  const CLAIMS = SCENE_CLAIMS;

  it("has a claim check for every situation", () => {
    const ids = advanced.flatMap((l) => l.scenarios!.map((s) => s.id));
    for (const id of ids) expect(CLAIMS[id], id).toBeDefined();
  });

  for (const lesson of advanced) {
    for (const s of lesson.scenarios!) {
      it(`${lesson.id}/${s.id}: the picture shows what the words say`, () => {
        expect(CLAIMS[s.id]?.(seen(s)), JSON.stringify({ ...seen(s), board: seen(s).board.id })).toBe(true);
      });
    }
  }

  it("the shop odds the lessons describe hold for the current set", () => {
    const details = JSON.parse(readFileSync(`data/sets/${currentSetNumber()}/set-details.json`, "utf8")) as { shopOdds: { levels: number[][] } };
    const at = (level: number, cost: number) => details.shopOdds.levels[level - 1][cost - 1];
    const peak = (cost: number) => details.shopOdds.levels.map((row) => row[cost - 1]).reduce((best, v, i, all) => (v > all[best] ? i : best), 0) + 1;
    expect(peak(2), "2-cost units are most common at level 6").toBe(6);
    expect(peak(3), "3-cost units are most common at level 7").toBe(7);
    expect(at(8, 4), "4-cost units far more common at 8 than 7").toBeGreaterThan(2 * at(7, 4));
    expect(at(6, 4), "4-cost units rare at level 6").toBeLessThan(0.1);
    expect(at(9, 4), "4-cost above 5-cost at level 9").toBeGreaterThan(at(9, 5));
  });
});
