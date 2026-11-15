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
 * one direct question, and no stat tiles; the facts that matter are in the words.
 */

const kit = getQuizKit()!;

/** Sentences in a text: a stop, question or exclamation mark followed by a space and a capital, digit or placeholder. */
const sentences = (text: string) => text.trim().split(/(?<=[.?!])\s+(?=[A-Z0-9{])/).filter(Boolean);

/** Situation sentences: everything before the closing question. */
function situationSentences(prompt: string, context = ""): number {
  return sentences(prompt).length - 1 + (context ? sentences(context).length : 0);
}

const ECONOMY_KINDS: GeneratedKind[] = ["level-or-roll", "spend-or-save", "keep-interest", "streak-gold", "streak-steps"];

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

  it("have at most two situation sentences, one closing question and no stat tiles", () => {
    for (const q of qs) {
      expect(situationSentences(q.prompt, q.context), q.key).toBeLessThanOrEqual(2);
      expect(q.prompt.trim().endsWith("?"), q.key).toBe(true);
      expect(sentences(q.prompt).filter((s) => s.endsWith("?")), q.key).toHaveLength(1);
      // Only the streak row (the point of a streak question) may be pictured.
      expect(q.picture === undefined || q.picture.type === "streak", q.key).toBe(true);
    }
  });

  it("level-or-roll and spend-or-save say why each other move loses", () => {
    for (const q of qs.filter((x) => x.kind === "level-or-roll" || x.kind === "spend-or-save")) {
      const others = q.options.map((o) => o.id).filter((id) => id !== q.correctOptionId);
      expect(Object.keys(q.optionNotes ?? {}).sort(), q.key).toEqual(others.sort());
    }
  });

  it("spend-or-save states every fact that could change the move", () => {
    // Read the facts back from the words; every moment that fits them must give the keyed move.
    for (const q of qs.filter((x) => x.kind === "spend-or-save")) {
      const p = q.prompt;
      const health = /health is high/i.test(p) ? "high" : /health is medium/i.test(p) ? "medium" : /low on health/i.test(p) ? "low" : null;
      expect(health, q.key).not.toBeNull();
      // The "no" wording is checked first: "several pairs but no strong unit" names a strong unit only to deny it.
      const said = <T,>(no: RegExp, yes: RegExp, a: T, b: T): T[] => (no.test(p) ? [b] : yes.test(p) ? [a] : [a, b]);
      const gold = said(/\d+ gold or less/, /more than \d+ gold/, "lot" as const, "little" as const);
      const winStreak = said(/not on a win streak/, /on a long win streak/, true, false);
      const pairs = said(/no pairs/, /several pairs/, true, false);
      const unitReady = said(/no strong unit/, /strong unit/, true, false);
      // The board type, in the maker's words (BOARD_WORDS): a board that levels up, or one that stays low on purpose.
      const reroll = said(/board that levels up/, /board stays at on purpose/, true, false);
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
