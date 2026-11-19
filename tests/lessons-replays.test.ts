// Lesson replays (lib/lessons/replays, content/lessons/replays): the loader's
// rules, and the writers' own checks ported from their scratch validators, so
// a boards or set-data refresh that breaks a replay's picture, numbers or
// wording fails here.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { HEALTH_BANDS } from "@/config/quiz";
import { fightsBefore, healthRange } from "@/lib/game/player-damage";
import { TRACK_IDS, getLessons, lessonValues } from "@/lib/lessons";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import { figureText } from "@/lib/lessons/figures";
import { REPLAY_LIMITS, getReplays, lessonsWithReplays, questionKey, validateReplayFile, type LessonReplay } from "@/lib/lessons/replays";
import { resolveScene, sceneBoard } from "@/lib/lessons/scenario-scene";
import { SCENE_CLAIMS, seenOf } from "@/lib/lessons/scene-claims";
import { BAND_MARGIN, bandOf, scenarioText, stageNumber, type LessonScenario } from "@/lib/lessons/scenarios";
import { decide, type Move, type Situation as TableSituation } from "@/lib/lessons/spend-or-save";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

const lessons = TRACK_IDS.flatMap((track) => getLessons(track));
const replaySets = lessons.map((lesson) => ({ lesson, replays: getReplays(lesson.id) }));
const situations = replaySets.flatMap(({ lesson, replays }) =>
  replays.flatMap((replay) => replay.situations.map((s) => ({ lesson, replay, s, at: `${lesson.id}/${replay.id}/${s.id}` }))),
);

type Details = {
  units: Record<string, { traits: string[]; range: number; role: string }>;
  traits: Record<string, { breakpoints: number[] }>;
  items: Record<string, { stats?: string[] }>;
  shopOdds: { levels: number[][] };
};
const details = JSON.parse(readFileSync(`data/sets/${currentSetNumber()}/set-details.json`, "utf8")) as Details;
const augmentNames = Object.values(
  (JSON.parse(readFileSync(`data/sets/${currentSetNumber()}/tft-augments.json`, "utf8")) as { data: Record<string, { name: string }> }).data,
).map((a) => String(a.name).trim());
const catalog = getCatalog(getSetLookup(currentSetNumber())!);
const names = [...new Set([...catalog.units, ...catalog.traits, ...catalog.components, ...catalog.recipes].map((x) => x.name).concat(augmentNames))].filter(
  (n) => n.length >= 3,
);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Any unit, trait, item or augment name as a whole word. */
const anyName = new RegExp(`\\b(?:${names.map(escape).join("|")})\\b`);

function replayText(replay: LessonReplay): string[] {
  return [
    replay.label,
    ...replay.situations.flatMap(scenarioText),
    ...replay.checks.flatMap((c) => [c.question, ...c.options.map((o) => o.text), c.explanation, ...Object.values(c.optionNotes ?? {})]),
    ...Object.values(replay.figures ?? {}).flatMap((f) => figureText(f)),
  ];
}

describe("replay files", () => {
  it("every lesson has at least 3 replays, and every replay file names a lesson", () => {
    for (const { lesson, replays } of replaySets) expect(replays.length, lesson.id).toBeGreaterThanOrEqual(REPLAY_LIMITS.replays.min);
    const ids = new Set(lessons.map((l) => l.id));
    for (const id of lessonsWithReplays()) expect(ids.has(id), id).toBe(true);
  });

  it("replays have unique ids, short labels, 1 or 2 situations and as many checks as their lesson", () => {
    for (const { lesson, replays } of replaySets) {
      expect(new Set(replays.map((r) => r.id)).size, lesson.id).toBe(replays.length);
      for (const r of replays) {
        expect(r.label.trim().split(/\s+/).length, `${lesson.id}/${r.id}`).toBeLessThan(8);
        expect(r.situations.length, `${lesson.id}/${r.id}`).toBeGreaterThanOrEqual(1);
        expect(r.situations.length, `${lesson.id}/${r.id}`).toBeLessThanOrEqual(2);
        expect(r.checks, `${lesson.id}/${r.id}`).toHaveLength(lesson.checks.length);
      }
    }
  });

  it("no check repeats a question from its lesson or another replay, and each has 3 options", () => {
    for (const { lesson, replays } of replaySets) {
      const seen = new Set(lesson.checks.map((c) => questionKey(c.question)));
      for (const c of replays.flatMap((r) => r.checks)) {
        expect(seen.has(questionKey(c.question)), `${lesson.id}: "${c.question}"`).toBe(false);
        seen.add(questionKey(c.question));
        expect(c.options, `${lesson.id}: "${c.question}"`).toHaveLength(3);
      }
    }
  });

  it("every situation id is unique across the course", () => {
    const ids = [...lessons.flatMap((l) => (l.scenarios ?? []).map((s) => s.id)), ...situations.map(({ s }) => s.id)];
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(twice).toEqual([]);
  });

  it("swapped card pictures match a card heading, keep its kind, differ from it and draw", () => {
    for (const { lesson, replays } of replaySets) {
      for (const r of replays) {
        for (const [heading, figure] of Object.entries(r.figures ?? {})) {
          const own = lesson.sections.find((s) => s.heading === heading)?.figure;
          expect(own, `${lesson.id}/${r.id}: "${heading}"`).toBeDefined();
          expect(figure.kind, `${lesson.id}/${r.id}: "${heading}"`).toBe(own!.kind);
          expect(figure, `${lesson.id}/${r.id}: "${heading}" is the card's own picture`).not.toEqual(own);
          expect(resolveFigure(figure), `${lesson.id}/${r.id}: "${heading}"`).not.toBeNull();
        }
      }
    }
  });
});

describe("the replay loader", () => {
  const lesson = lessons.find((l) => l.id === "gold")!;
  const good = () => JSON.parse(readFileSync("content/lessons/replays/quick-start/gold.json", "utf8")) as { lessonId: string; track: string; replays: Record<string, unknown>[] };
  const values = lessonValues();
  const load = (raw: unknown) => validateReplayFile(raw, lessons, values);

  it("accepts a good file and fills its placeholders", () => {
    const { lessonId, replays } = load(good());
    expect(lessonId).toBe("gold");
    expect(replays.flatMap(replayText).filter((t) => /\{\{|\}\}/.test(t))).toEqual([]);
  });

  it("rejects a file for an unknown lesson, the wrong track or too few replays", () => {
    expect(() => load({ ...good(), lessonId: "nope" })).toThrow(/lessonId/);
    expect(() => load({ ...good(), track: "decisions" })).toThrow(/track/);
    const few = good();
    few.replays = few.replays.slice(0, 2);
    expect(() => load(few)).toThrow(/at least 3/);
  });

  it("rejects two replays with one id, a long label, a wrong check count or a repeated question", () => {
    const dup = good();
    dup.replays[1].id = dup.replays[0].id;
    expect(() => load(dup)).toThrow(/two replays/);
    const long = good();
    long.replays[0].label = "One two three four five six seven eight";
    expect(() => load(long)).toThrow(/label/);
    const count = good();
    count.replays[0].checks = (count.replays[0].checks as unknown[]).slice(1);
    expect(() => load(count)).toThrow(/as many as the lesson/);
    const repeat = good();
    (repeat.replays[0].checks as { question: string }[])[0].question = lesson.checks[0].question;
    expect(() => load(repeat)).toThrow(/repeats a question/);
  });

  it("rejects a picture for a heading the lesson does not have, or of another kind", () => {
    const heading = good();
    heading.replays[0].figures = { "Not a heading": { kind: "gold", show: "interest", gold: 29 } };
    expect(() => load(heading)).toThrow(/not a card heading/);
    const withFigure = lesson.sections.find((s) => s.figure)!;
    const kind = good();
    const other = withFigure.figure!.kind === "streak" ? { kind: "gold", show: "interest", gold: 29 } : { kind: "streak", results: "WWL" };
    kind.replays[0].figures = { [withFigure.heading]: other };
    expect(() => load(kind)).toThrow(/same kind/);
  });

  it("runs situations through the lesson rules (here: a carousel round is not a fight)", () => {
    const bad = good();
    const s = (bad.replays[0].situations as { state: { stage: string } }[])[0];
    s.state.stage = `3-${rules.carouselRound}`;
    expect(() => load(bad)).toThrow(/carousel or monster/);
  });
});

describe("replay situations are believable moments", () => {
  it("list no more results than fights already played, and 2-1 is the first fight", () => {
    for (const { s, at } of situations) {
      expect((s.state.results ?? "").length, at).toBeLessThanOrEqual(fightsBefore(s.state.stage).length);
      if (s.state.stage === "2-1") expect([s.state.health, s.state.results ?? ""], at).toEqual([rules.startingHealth, ""]);
    }
  });

  // Every surface's health against the damage rules' generous worst case: tests/content-health.test.ts. Replays keep this stricter writers' bound.
  it("keep health reachable: no lower than every possible loss before the round could leave it (a board of stage + 4 units)", () => {
    const worstLoss = (stage: number) => rules.playerDamageBaseByStage[stage - 1] + Math.min(rules.maxLevel, stage + 4) * rules.playerDamagePerUnit;
    for (const { s, at } of situations) {
      const fights = fightsBefore(s.state.stage);
      const results = s.state.results ?? "";
      const unknown = fights.length - results.length;
      // Fights before the listed results may have been losses; listed ones count only when lost.
      const most = fights.reduce((sum, stage, i) => sum + (i < unknown || results[i - unknown] === "L" ? worstLoss(stage) : 0), 0);
      expect(s.state.health, at).toBeGreaterThanOrEqual(rules.startingHealth - most);
    }
  });

  it("keep stage 2 health within what the listed losses could cost (unlisted stage 2 fights count as wins)", () => {
    for (const { s, at } of situations) {
      if (stageNumber(s.state.stage) !== 2) continue;
      const fights = fightsBefore(s.state.stage).length;
      expect(s.state.health, at).toBeGreaterThanOrEqual(healthRange(s.state.stage, (s.state.results ?? "").padStart(fights, "W")).min);
    }
  });

  it("keep each health clearly inside one band", () => {
    for (const { s, at } of situations) {
      for (const edge of [HEALTH_BANDS.high, HEALTH_BANDS.low]) expect(Math.abs(s.state.health - edge), at).toBeGreaterThanOrEqual(BAND_MARGIN);
    }
  });

  it("draw every board: a saved board's units filling exactly the level, labelled made-up when it has extras", () => {
    for (const { s, at } of situations) {
      const view = resolveScene(s.scene, s.state);
      expect(view, at).not.toBeNull();
      expect(view!.pieces, at).toHaveLength(s.state.level);
      expect(view!.bench, at).toHaveLength(rules.benchSize);
      expect(view!.alt, at).toMatch(/^Picture of the game: /);
      if (s.scene.pairs || s.scene.waiting || s.scene.parts) expect(view!.label, at).toContain("made-up moment");
    }
  });

  it("only put a unit ready on the bench that the level's shop can offer", () => {
    for (const { s, at } of situations) {
      const ready = resolveScene(s.scene, s.state)!.bench.find((u) => u?.waiting);
      if (!ready) continue;
      expect(details.shopOdds.levels[s.state.level - 1][ready.face.cost - 1], at).toBeGreaterThan(0);
    }
  });

  it("draw every walkthrough figure", () => {
    for (const { s, at } of situations) if (s.figure) expect(resolveFigure(s.figure), at).not.toBeNull();
  });
});

describe("replay wording", () => {
  it("never names a unit, trait, item or augment (pictures pick those from set data)", () => {
    for (const { lesson, replays } of replaySets) {
      for (const replay of replays) {
        for (const text of replayText(replay)) expect(text.match(anyName)?.[0], `${lesson.id}/${replay.id}: "${text}"`).toBeUndefined();
      }
    }
  });

  it("follows the lesson voice rules", () => {
    for (const { lesson, replays } of replaySets) {
      for (const replay of replays) {
        for (const text of replayText(replay)) {
          const at = `${lesson.id}/${replay.id}`;
          expect(text, at).not.toMatch(/\b(rank|mmr|elo|ladder)\b/i);
          expect(text, at).not.toContain(`${HEALTH_BANDS.high} health`);
          expect(text, at).not.toContain(`${HEALTH_BANDS.low} health`);
          expect(text, at).not.toMatch(/\b\d gold (unit|carry|tank)|\b\d-gold\b/i);
          expect(text, at).not.toMatch(/level 1[1-9]/i);
          expect(text, at).not.toMatch(/\{\{|\}\}/);
          expect(text, at).not.toMatch(/unit waiting|waiting unit/i);
          expect(text, at).not.toMatch(/!|\b(simply|pro tip|econ|rolldown|let.s dive)\b/i);
          expect(text, at).not.toMatch(/\b(metatft|tactics\.tools|tft academy|mobalytics)\b/i);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Words match pictures: what each situation's text says about its board,
// checked against the board the scene draws (ported from the replay writers'
// validators). A new situation needs a claim here.

/** What a situation's picture shows, by role (lib/lessons/scene-claims `seenOf`), from the board the picker chose. */
function seen(s: LessonScenario) {
  return seenOf(sceneBoard(s.scene, s.state)!, resolveScene(s.scene, s.state)!, s.state);
}
const CLAIMS = SCENE_CLAIMS;

/**
 * Pure economy moments: the spend-or-save table's inputs (health from the
 * situation itself) and the move the situation teaches, with its option when
 * the option ids name the move. The table covers a leveling board before its
 * big roll at level 8 (owner, 2026-11-15), so moments at or after that roll
 * (first-game-plan-r3-spend-savings, ahead-at-level-8) are left out. A
 * reroll board at its level is in: its slow roll and its roll-down are both
 * the table's "roll".
 */
const TABLE: Record<string, Omit<TableSituation, "health" | "gold"> & { gold?: TableSituation["gold"]; move: Move; option?: string }> = {
  // quick-start
  "gold-r1-below-a-step": { reroll: false, pairs: false, unitReady: false, winStreak: false, move: "hold" },
  "gold-r2-spend-late": { reroll: false, pairs: false, unitReady: false, winStreak: false, move: "roll" },
  "gold-r3-losing-streak": { reroll: false, pairs: false, unitReady: false, winStreak: false, move: "hold" },
  // High health, pairs and gold above 50: the table's slow roll of the spare (interest kept, said in the walkthrough).
  "level-or-reroll-r1-spare-gold": { reroll: true, pairs: true, unitReady: false, winStreak: false, move: "roll" },
  "level-or-reroll-r2-unit-ready": { reroll: false, pairs: false, unitReady: true, winStreak: false, move: "level" },
  "level-or-reroll-r3-usual-time": { reroll: true, pairs: true, unitReady: false, winStreak: false, move: "roll" },
  // Buying one copy and building an item is not rolling or levelling.
  "first-game-plan-r1-early-game": { reroll: false, pairs: true, unitReady: false, winStreak: false, move: "hold" },
  "first-game-plan-r2-steady-pace": { reroll: false, pairs: false, unitReady: true, winStreak: false, move: "level" },
  // Buy copies from free shops, no rolling.
  "shop-and-upgrades-r2-contested": { reroll: false, pairs: false, unitReady: false, winStreak: false, move: "hold" },
  "shop-and-upgrades-r3-uncontested": { reroll: false, pairs: false, unitReady: false, winStreak: false, move: "hold" },
  // decisions
  "spare-gold-unit-ready": { reroll: false, pairs: false, unitReady: true, gold: "lot", winStreak: false, move: "level", option: "level" },
  "medium-nothing-to-finish": { reroll: true, pairs: false, unitReady: false, gold: "little", winStreak: false, move: "hold", option: "hold" },
  "streak-on-a-cheap-board": { reroll: true, pairs: true, unitReady: false, gold: "lot", winStreak: true, move: "roll", option: "roll-spare" },
  "loss-streak-at-the-spike": { reroll: true, pairs: true, unitReady: false, gold: "lot", winStreak: false, move: "roll", option: "roll" },
  "pairs-in-stage-2": { reroll: false, pairs: true, unitReady: false, gold: "little", winStreak: false, move: "hold", option: "save" },
  "low-health-late-gold": { reroll: false, pairs: false, unitReady: false, gold: "lot", winStreak: false, move: "level-roll", option: "level-roll" },
  "upgraded-streak": { reroll: false, pairs: false, unitReady: false, gold: "little", winStreak: true, move: "hold", option: "hold" },
  "streak-before-the-spike": { reroll: false, pairs: false, unitReady: true, gold: "little", winStreak: true, move: "level", option: "level" },
  "level-ten-low": { reroll: false, pairs: false, unitReady: false, gold: "lot", winStreak: false, move: "level-roll", option: "level-roll" },
};

describe("replay words match their pictures", () => {
  const claimed = situations.filter(({ lesson }) => lesson.track !== "next-steps");

  it("has a claim for every quick-start and decisions replay situation, and none left over", () => {
    // SCENE_CLAIMS also holds the Advanced lessons' situations (tests/lessons-advanced.test.ts checks those).
    const ids = claimed.map(({ s }) => s.id);
    for (const id of ids) expect(CLAIMS[id], id).toBeDefined();
    // None left over: every claim belongs to a replay situation here or an Advanced lesson's worked situation.
    const advanced = lessons.flatMap((l) => (l.scenarios ?? []).map((s) => s.id));
    expect(Object.keys(CLAIMS).sort()).toEqual([...ids, ...advanced].sort());
  });

  for (const { s, at } of claimed) {
    it(`${at}: the picture shows what the words say`, () => {
      const claim = CLAIMS[s.id];
      expect(claim, at).toBeDefined();
      expect(claim(seen(s)), JSON.stringify({ ...seen(s), board: seen(s).board.id })).toBe(true);
    });
  }

  it("economy moments teach the spend-or-save table's move", () => {
    const ids = new Set(situations.map(({ s }) => s.id));
    for (const id of Object.keys(TABLE)) expect(ids.has(id), `${id} is not a replay situation`).toBe(true);
    for (const { s, at } of situations) {
      const row = TABLE[s.id];
      if (!row) continue;
      const { move, option, ...inputs } = row;
      // "A lot of gold" is more than the gold that earns the most interest, unless the row says otherwise.
      const gold = inputs.gold ?? (s.state.gold > rules.maxInterestGold ? "lot" : "little");
      expect(decide({ ...inputs, gold, health: bandOf(s.state.health) }).move, at).toBe(move);
      if (option) expect(s.bestOptionId, at).toBe(option);
    }
  });
});
