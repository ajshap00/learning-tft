import { describe, expect, it } from "vitest";
import decisions from "@/content/quizzes/final/decisions.json";
import nextSteps from "@/content/quizzes/final/next-steps.json";
import quickStart from "@/content/quizzes/final/quick-start.json";
import { seededRng } from "@/lib/game/sandbox";
import { allSituations, decide, type Situation } from "@/lib/lessons/spend-or-save";
import { getQuizKit } from "@/lib/quizzes/load";
import { MAKERS, allLevelOrRoll } from "@/lib/quizzes/makers";
import type { GeneratedKind, QuizQuestion } from "@/lib/quizzes/types";

/**
 * Gold and economy questions read as one situation, one tradeoff, one
 * decision (owner, 2026-11-15): at most two short sentences of situation, then
 * one direct question. No stat tiles, except spend-or-save, whose six facts
 * read as a lookup table in one sentence (audit Q-7): its facts are tiles, as
 * in the advanced scenarios, and the stem keeps one sentence for the board.
 */

const kit = getQuizKit()!;

/** Sentences in a text: a stop, question or exclamation mark followed by a space and a capital, digit or placeholder. */
const sentences = (text: string) => text.trim().split(/(?<=[.?!])\s+(?=[A-Z0-9{])/).filter(Boolean);

/** Situation sentences: everything before the closing question. */
function situationSentences(prompt: string, context = ""): number {
  return sentences(prompt).length - 1 + (context ? sentences(context).length : 0);
}

const ECONOMY_KINDS: GeneratedKind[] = ["level-or-roll", "spend-or-save", "keep-interest", "round-income", "interest-cap", "streak-gold", "streak-steps"];

function economyQuestions(): QuizQuestion[] {
  const out = new Map<string, QuizQuestion>();
  for (const q of allLevelOrRoll(kit)) out.set(q.key, q);
  for (const kind of ECONOMY_KINDS)
    for (let seed = 1; seed <= 200; seed++) {
      const q = MAKERS[kind](kit, seededRng(seed));
      if (q && !out.has(q.key)) out.set(q.key, q);
    }
  return [...out.values()];
}

/** The final quiz questions about gold, levels, rolling and streaks. */
const ECONOMY_FINALS = new Set([
  "dc-winning-board-rolls-less",
  "dc-low-health-roll-at-seven",
  "dc-level-on-the-timetable",
  "dc-no-gold-for-both",
  "dc-streak-check-fails-scouting",
  "dc-saving-income",
  "dc-gold-is-not-a-score",
  "dc-fast-8-pairs-in-stage-3",
  "dc-why-healthy-roll-less",
  "dc-stage-6-gold-left",
  "dc-saving-plan-health-runs-out",
  "dc-lobby-spikes-stage-3",
  "dc-one-lucky-win",
  "dc-win-streak-worth-more",
  "dc-early-units-at-low-health",
  "dc-contest-at-low-health",
  "dc-late-gold-to-the-tank",
  "dc-fourth-of-four-go-bold",
  "dc-flex-three-star-first",
  "ns-stage5-gold-core-first",
  "ns-loss-streak-plan-spend",
  "ns-streak-count-after-win",
  "ns-streak-count-after-loss",
  "ns-win-streak-your-window",
  "ns-loss-streak-not-safer",
  "ns-level-then-swap",
  "ns-uncontested-roll-low-health",
  "qs-late-losses-roll-pairs",
  "qs-early-losses-spend-every-coin",
  "qs-healthy-early-keep-gold",
  "qs-gold-after-a-lost-round",
  "qs-interest-counted-at-round-end",
  "qs-medium-health-spare-gold",
  "qs-win-streak-broken",
  "qs-pricey-plan-save-and-level",
  "qs-staying-low-backfires",
  "qs-gold-at-max-level",
  "qs-why-spend-from-stage-5",
  "qs-healthy-midgame-pairs",
  "qs-pricey-plan-rolled-low",
]);

describe("economy questions", () => {
  const qs = economyQuestions();

  it("covers every economy kind", () => {
    expect(new Set(qs.map((q) => q.kind))).toEqual(new Set(ECONOMY_KINDS));
  });

  it("have at most two situation sentences, one closing question and no stat tiles but spend-or-save's", () => {
    for (const q of qs) {
      expect(situationSentences(q.prompt, q.context), q.key).toBeLessThanOrEqual(2);
      expect(q.prompt.trim().endsWith("?"), q.key).toBe(true);
      expect(sentences(q.prompt).filter((s) => s.endsWith("?")), q.key).toHaveLength(1);
      // Only the streak row (the point of a streak question) may be pictured, and spend-or-save's facts.
      if (q.kind === "spend-or-save") expect(q.picture?.type, q.key).toBe("facts");
      else expect(q.picture === undefined || q.picture.type === "streak", q.key).toBe(true);
    }
  });

  it("level-or-roll and spend-or-save say why each other move loses", () => {
    for (const q of qs.filter((x) => x.kind === "level-or-roll" || x.kind === "spend-or-save")) {
      const others = q.options.map((o) => o.id).filter((id) => id !== q.correctOptionId);
      expect(Object.keys(q.optionNotes ?? {}).sort(), q.key).toEqual(others.sort());
    }
  });

  it("spend-or-save states every fact that could change the move", () => {
    // Read the facts back from the tiles and the stem; every moment that fits them must give the keyed move.
    for (const q of qs.filter((x) => x.kind === "spend-or-save")) {
      const p = q.prompt;
      if (q.picture?.type !== "facts") throw new Error(`${q.key}: facts expected`);
      const tile = new Map(q.picture.facts.map((f) => [f.label, f.value]));
      const health = ({ High: "high", Medium: "medium", Low: "low" } as const)[tile.get("Health") as "High"] ?? null;
      expect(health, q.key).not.toBeNull();
      const said = <T,>(label: string, yes: RegExp, no: RegExp, a: T, b: T): T[] => {
        const v = tile.get(label);
        return v === undefined ? [a, b] : yes.test(v) ? [a] : no.test(v) ? [b] : [];
      };
      // The gold tile matches the reasons' wording: "50 gold or less" and "more than 50 gold".
      const gold = said("Gold", /^More than \d+$/, /^\d+ or less$/, "lot" as const, "little" as const);
      const winStreak = said("Win streak", /^Long$/, /^None$/, true, false);
      const pairs = said("Bench pairs", /^Several$/, /^None$/, true, false);
      const unitReady = said("Strong unit waiting", /^Yes$/, /^No$/, true, false);
      for (const facts of [gold, pairs, unitReady]) expect(facts, q.key).toHaveLength(1);
      // The board type, in the maker's words (BOARD_WORDS): a board that levels up, or one that stays low on purpose.
      const reroll = /board that levels up/.test(p) ? [false] : /board stays at on purpose/.test(p) ? [true] : [true, false];
      // Pairs come with what they are worth, so the key is clear-cut (docs/rules/spending.md: early rolls need valuable pairs).
      if (pairs[0]) expect(p, q.key).toMatch(/Your bench pairs are /);
      const fits: Situation[] = allSituations().filter(
        (s) =>
          s.health === health &&
          reroll.includes(s.reroll) &&
          gold.includes(s.gold) &&
          winStreak.includes(s.winStreak) &&
          pairs.includes(s.pairs) &&
          unitReady.includes(s.unitReady),
      );
      expect(fits.length, q.key).toBeGreaterThan(0);
      for (const s of fits) expect(decide(s).move, `${q.key}: ${p}`).toBe(q.correctOptionId);
    }
  });

  it("final quiz economy questions have at most two situation sentences and one question", () => {
    const all = [...decisions.questions, ...nextSteps.questions, ...quickStart.questions];
    const found = all.filter((q) => ECONOMY_FINALS.has(q.id));
    expect(found.map((q) => q.id).sort()).toEqual([...ECONOMY_FINALS].sort());
    for (const q of found) {
      expect(situationSentences(q.question), q.id).toBeLessThanOrEqual(2);
      expect(q.question.trim().endsWith("?"), q.id).toBe(true);
    }
  });
});
