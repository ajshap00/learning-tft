import { describe, expect, it } from "vitest";
import { HEALTH_BANDS } from "@/config/quiz";
import { TRACK_IDS, TRACK_SHAPE, getLessons, getTrack, type Lesson } from "@/lib/lessons";
import { CHECK_ORDER, openingBoard, openingVerdict, type OpeningCheck } from "@/lib/lessons/opening-check";
import { MOVES, allSituations, decide, isClearCut, situationKey, whatWouldChange, type Situation } from "@/lib/lessons/spend-or-save";
import {
  CHECKLIST,
  EXAMPLE_BOARD_TICKS,
  TOUGH_KINDS,
  TOUGH_STAT,
  WEAK_SPOT_GAP,
  allBuilds,
  baseline,
  buildVerdict,
  damageTakenMultiplier,
  effectiveHealth,
  itemAdds,
  maxHealthBonus,
  tankBase,
  toughItems,
  toughness,
  weakSpot,
  type ToughSetup,
} from "@/lib/lessons/team-strength";
import rules from "@/data/rules.json";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { figureText } from "@/lib/lessons/figures";

const catalog = getCatalog(getSetLookup(currentSetNumber())!);

function allText(lesson: Lesson): string {
  return [
    lesson.title,
    lesson.subtitle,
    lesson.goal,
    lesson.visualAlt,
    lesson.pictureTask,
    ...lesson.sections.flatMap((s) => [s.heading, ...s.lines, ...figureText(s.figure)]),
    ...(lesson.terms ?? []).flatMap((t) => [t.term, t.meaning]),
    ...lesson.inGame,
    lesson.mistake ?? "",
    ...(lesson.recap ?? []),
    ...lesson.checks.flatMap((c) => [c.question, ...c.options.map((o) => o.text), c.explanation, ...Object.values(c.optionNotes ?? {})]),
  ].join(" ");
}

describe("decisions track", () => {
  const lessons = getLessons("decisions");

  it("is the third track, Advanced, opening with three lessons in order and new pictures", () => {
    expect(TRACK_IDS).toEqual(["quick-start", "next-steps", "decisions"]);
    expect(getTrack("decisions").title).toBe("Make the right call");
    expect(getTrack("decisions").level).toBe("Advanced");
    expect(lessons.slice(0, 3).map((l) => l.id)).toEqual(["spend-or-save", "team-strength", "your-opening"]);
    expect(lessons.map((l) => l.order)).toEqual(lessons.map((_, i) => i + 1));
    expect(lessons.slice(0, 3).map((l) => l.visual)).toEqual(["spend-or-save", "team-strength", "opening-check"]);
  });

  it("each lesson has 4 to 6 sections, 3 to 5 tips, a mistake, terms and exactly 3 checks", () => {
    for (const lesson of lessons) {
      expect(lesson.sections.length, lesson.id).toBeGreaterThanOrEqual(4);
      expect(lesson.sections.length, lesson.id).toBeLessThanOrEqual(TRACK_SHAPE.decisions.sections.max);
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
    expect(all).toHaveLength(3 * 2 * 2 * 2 * 2 * 2);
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

  it("a reroll board rolls at low health, slow rolls above the top interest step, rolls a little for pairs on a high-health win streak, and never levels", () => {
    for (const s of find({ reroll: true })) {
      const expected = s.health === "low" || s.gold === "lot" || (s.health === "high" && s.winStreak && s.pairs) ? "roll" : "hold";
      expect(decide(s).move, situationKey(s)).toBe(expected);
    }
  });

  it("a leveling board at low health with a lot of gold rolls for pairs alone, otherwise levels and rolls", () => {
    for (const s of find({ reroll: false, health: "low", gold: "lot", pairs: true, unitReady: false })) expect(decide(s).move).toBe("roll");
    for (const s of find({ reroll: false, health: "low", gold: "lot", pairs: false })) expect(decide(s).move).toBe("level-roll");
  });

  it("a leveling board never rolls for pairs at medium health: it levels with a unit ready or gold to spare, otherwise holds (owner, 2026-11-15)", () => {
    for (const s of find({ reroll: false, health: "medium" })) {
      const expected = s.unitReady || s.gold === "lot" ? "level" : "hold";
      expect(decide(s).move, situationKey(s)).toBe(expected);
    }
  });

  it("level and roll needs a lot of gold, a leveling board and low health", () => {
    for (const s of all.filter((s) => decide(s).move === "level-roll")) {
      expect(s.gold, situationKey(s)).toBe("lot");
      expect(s.health, situationKey(s)).toBe("low");
      expect(s.reroll, situationKey(s)).toBe(false);
    }
  });

  it("a leveling board at high health levels with gold above the top step or a unit ready, and rolls only for pairs on a win streak", () => {
    for (const s of find({ reroll: false, health: "high", winStreak: false })) {
      expect(decide(s).move, situationKey(s)).toBe(s.gold === "lot" || s.unitReady ? "level" : "hold");
    }
    for (const s of find({ reroll: false, health: "high", winStreak: true })) {
      const expected = s.unitReady ? "level" : s.pairs ? "roll" : s.gold === "lot" ? "level" : "hold";
      expect(decide(s).move, situationKey(s)).toBe(expected);
    }
  });

  it("gold above the top interest step is never rolled away on a leveling board above low health without a streak (owner, 2026-11-15)", () => {
    for (const s of find({ reroll: false, gold: "lot", winStreak: false }).filter((s) => s.health !== "low")) {
      expect(decide(s).move, situationKey(s)).not.toBe("roll");
    }
  });

  it("the quiz leaves out moments where two moves are defensible", () => {
    const clear = all.filter(isClearCut);
    expect(clear.length).toBeGreaterThan(all.length / 8);
    // Gold to spare on a leveling board with nothing to add: experience and saving for the big roll both fit.
    for (const s of find({ reroll: false, gold: "lot", unitReady: false }).filter((s) => s.health !== "low")) {
      expect(isClearCut(s), situationKey(s)).toBe(false);
    }
    // Pairs and a waiting unit pulling different ways stay out unless the table levels and rolls.
    for (const s of all.filter((s) => s.pairs && s.unitReady && isClearCut(s))) {
      const pairsAlone = decide({ ...s, unitReady: false }).move;
      const unitAlone = decide({ ...s, pairs: false }).move;
      expect(decide(s).move === "level-roll" || (pairsAlone === "roll") === (unitAlone === "roll"), situationKey(s)).toBe(true);
    }
    for (const s of find({ health: "medium", gold: "little", reroll: true })) expect(isClearCut(s), situationKey(s)).toBe(false);
  });

  it("never levels with nothing to add and no gold above the top step unless health is low", () => {
    for (const s of all.filter((s) => decide(s).move === "level" && !s.unitReady && s.gold === "little")) {
      expect(s.health, situationKey(s)).toBe("low");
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

describe("team strength: stack or mix", () => {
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

  const items = toughItems(catalog.components, catalog.recipes);
  const lookup = getSetLookup(currentSetNumber())!;
  const real = items ? itemAdds(items, (id) => lookup.item(id)?.textNumbers) : null;
  const art = getLessonArt();
  type Numbers = Pick<ToughSetup, "adds" | "base">;

  it("uses the shown board's tank at its star level, with only health scaled by the star multiplier", () => {
    expect(art.tough).not.toBeNull();
    const stats = art.tank!.unit.stats!;
    const { base } = art.tough!;
    expect(base.stars).toBe(art.tank!.stars);
    expect(base.health).toBe(Math.round(stats.health! * rules.healthStarMultipliers[base.stars - 1]));
    expect(base.armor).toBe(stats.armor);
    expect(base.magicResist).toBe(stats.magicResist);
    expect(tankBase({ health: 1000, armor: 40, magicResist: 40 }, 2, rules.healthStarMultipliers)).toEqual({ health: 1800, armor: 40, magicResist: 40, stars: 2 });
    expect(tankBase({ health: null, armor: 40, magicResist: 40 }, 2, rules.healthStarMultipliers)).toBeNull();
  });

  it("reads each item's max-health bonus by its row name", () => {
    expect(maxHealthBonus([{ name: "x", row: "MaxHealthMultiplier", raw: 1.06 }])).toBe(0.06);
    expect(maxHealthBonus([{ name: "y", row: "HealthMaxMultiplier", raw: 1.18 }])).toBe(0.18);
    expect(maxHealthBonus([{ name: "z", row: "PercentHealthHeal", raw: 0.025 }])).toBe(0);
    expect(maxHealthBonus(undefined)).toBe(0);
    // Each chosen item's bonus is the one its saved text shows.
    for (const kind of TOUGH_KINDS) {
      const shown = (lookup.item(items![kind].id)?.textNumbers ?? [])
        .filter((n) => /health/i.test(n.row) && n.row.endsWith("Multiplier"))
        .reduce((total, n) => total + Number(n.shown) / 100, 0);
      expect(real![kind].maxHealth, kind).toBeCloseTo(shown, 6);
    }
  });

  it("max-health bonuses add up, then multiply the tank's health with any flat health", () => {
    const numbers: Numbers = {
      base: { health: 1000, armor: 40, magicResist: 40, stars: 2 },
      adds: { health: { stat: 500, maxHealth: 0.2 }, armor: { stat: 50, maxHealth: 0.05 }, magicResist: { stat: 50, maxHealth: 0.05 } },
    };
    expect(toughness(["health", "armor", "magicResist"], numbers).health).toBe(Math.round(1500 * 1.3));
    expect(toughness([null, null, null], numbers).health).toBe(1000);
  });

  // True statements, for the shown tank and for every unit in the set at 2 stars with the chosen items.
  const cases: [string, Numbers][] = [
    ["the shown tank", art.tough!],
    ...catalog.units.flatMap((u): [string, Numbers][] => {
      const base = tankBase(u.stats, 2, rules.healthStarMultipliers);
      return base && real ? [[u.name, { base, adds: real }]] : [];
    }),
  ];

  it("three armor items leave the magic bar as the weak spot, and three magic resist items the attack bar", () => {
    for (const [name, numbers] of cases) {
      expect(weakSpot(toughness(["armor", "armor", "armor"], numbers)), name).toBe("magic");
      expect(weakSpot(toughness(["magicResist", "magicResist", "magicResist"], numbers)), name).toBe("attack");
    }
    expect(buildVerdict(["armor", "armor", "armor"], art.tough!)).toMatch(/magic bar stays short/);
    expect(buildVerdict(["magicResist", "magicResist", "magicResist"], art.tough!)).toMatch(/attack bar stays short/);
  });

  it(`one of each keeps both bars within ${WEAK_SPOT_GAP * 100}% of each other, and health raises both bars`, () => {
    for (const [name, numbers] of cases) {
      const mix = toughness(["health", "armor", "magicResist"], numbers);
      expect(mix.worst, name).toBeGreaterThanOrEqual(Math.max(mix.vsAttack, mix.vsMagic) * (1 - WEAK_SPOT_GAP));
      expect(weakSpot(mix), name).toBeNull();
      const health = toughness(["health", "health", "health"], numbers);
      const none = toughness([null, null, null], numbers);
      expect(health.vsAttack, name).toBeGreaterThan(none.vsAttack);
      expect(health.vsMagic, name).toBeGreaterThan(none.vsMagic);
    }
    expect(buildVerdict(["health", "armor", "magicResist"], art.tough!)).toMatch(/^Both bars are close/);
  });

  it("the three-health verdict claims the tallest shorter bar only when the numbers show it", () => {
    const numbers = art.tough!;
    const best = Math.max(...builds.map((b) => toughness(b, numbers).worst));
    const claims = /tallest shorter bar/.test(buildVerdict(["health", "health", "health"], numbers));
    expect(claims).toBe(toughness(["health", "health", "health"], numbers).worst === best);
  });

  it("picks one finished item per kind from the catalogue, each giving its kind's stat", () => {
    expect(items).not.toBeNull();
    const chosen = TOUGH_KINDS.map((kind) => items![kind]);
    expect(new Set(chosen.map((i) => i.id)).size).toBe(3);
    for (const kind of TOUGH_KINDS) {
      const item = items![kind];
      expect(item.category, kind).toBe("finished");
      expect(item.isComponent, kind).toBe(false);
      expect(item.recipe, kind).not.toBeNull();
      expect(item.stats?.find((s) => s.key === TOUGH_STAT[kind])?.value ?? 0, kind).toBeGreaterThan(0);
      expect(real![kind].stat, kind).toBe(item.stats!.find((s) => s.key === TOUGH_STAT[kind])!.value);
    }
    expect(toughItems([], [])).toBeNull();
  });

  it("prefers the item made from two of the kind's part, else the one giving the most of the stat", () => {
    const part = (id: string, key: string) => ({ ...catalog.components[0], id, name: id, stats: [{ key, value: 20 }] });
    const ref = (id: string) => ({ id, name: id, imageUrl: "x" });
    const made = (id: string, recipe: [string, string], stats: { key: string; value: number }[]) => ({
      ...items!.health,
      id,
      name: id,
      imageUrl: "x",
      category: "finished" as const,
      recipe: [ref(recipe[0]), ref(recipe[1])] as [ReturnType<typeof ref>, ReturnType<typeof ref>],
      stats,
    });
    const parts = [part("vest", "Armor"), part("cloak", "MagicResist"), part("belt", "Health"), part("gloves", "CritChance")];
    const pool = [
      made("double-vest", ["vest", "vest"], [{ key: "Armor", value: 40 }]),
      made("big-armor", ["vest", "belt"], [{ key: "Armor", value: 45 }, { key: "Health", value: 100 }]),
      // Two of the health part, but mainly another stat: not chosen for health.
      made("double-belt", ["belt", "belt"], [{ key: "AD", value: 30 }, { key: "Health", value: 50 }]),
      made("most-health", ["belt", "gloves"], [{ key: "Health", value: 300 }, { key: "CritChance", value: 20 }]),
      made("double-cloak", ["cloak", "cloak"], [{ key: "MagicResist", value: 60 }]),
    ];
    const picked = toughItems(parts, pool)!;
    expect(picked.armor.id).toBe("double-vest");
    expect(picked.health.id).toBe("most-health");
    expect(picked.magicResist.id).toBe("double-cloak");
    expect(itemAdds(picked, () => undefined)).toEqual({
      health: { stat: 300, maxHealth: 0 },
      armor: { stat: 40, maxHealth: 0 },
      magicResist: { stat: 60, maxHealth: 0 },
    });
  });

  it("the bars follow the items' stats: an armor item raises only armor, a magic resist item only magic resist", () => {
    const numbers = art.tough!;
    const base = toughness(["health", "health", "health"], numbers);
    const armor = toughness(["health", "health", "armor"], numbers);
    const mr = toughness(["health", "health", "magicResist"], numbers);
    expect(armor.armor - base.armor).toBe(numbers.adds.armor.stat);
    expect(armor.magicResist).toBe(base.magicResist);
    expect(armor.vsAttack).toBe(effectiveHealth(armor.health, armor.armor));
    expect(armor.vsMagic).toBe(effectiveHealth(armor.health, armor.magicResist));
    expect(armor.vsAttack).toBeGreaterThan(armor.vsMagic);
    expect(mr.vsMagic).toBeGreaterThan(mr.vsAttack);
    expect(mr.magicResist - base.magicResist).toBe(numbers.adds.magicResist.stat);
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
      out.push({ itemOnUpgrade: !!(n & 1), upgrades: !!(n & 2), clearWins: !!(n & 4), scouted: !!(n & 8) });
    }
    return out;
  };

  it("the halfway reason does not name a box that may already be ticked", () => {
    const v = openingVerdict({ itemOnUpgrade: true, upgrades: true, clearWins: false, scouted: false });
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
    expect(openingVerdict({ itemOnUpgrade: true, upgrades: true, clearWins: true, scouted: true }).plan).toBe("play-for-wins");
    expect(openingVerdict({ itemOnUpgrade: false, upgrades: false, clearWins: false, scouted: true }).plan).toBe("save");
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
    const none = { itemOnUpgrade: false, upgrades: false, clearWins: false, scouted: false };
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
