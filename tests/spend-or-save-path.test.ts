import { describe, expect, it } from "vitest";
import {
  HEALTH_BANDS_ORDER,
  QUESTION_ORDER,
  allSituations,
  decide,
  situationKey,
  walkPath,
  whatWouldChange,
  type Answers,
  type Move,
  type Question,
  type Situation,
} from "@/lib/lessons/spend-or-save";
import lesson01 from "@/content/lessons/decisions/01-spend-or-save.json";
import lesson04 from "@/content/lessons/decisions/04-roll-down-or-save.json";
import lesson05 from "@/content/lessons/decisions/05-streak-or-stabilise.json";
import replay01 from "@/content/lessons/replays/decisions/01-spend-or-save.json";
import replay04 from "@/content/lessons/replays/decisions/04-roll-down-or-save.json";
import replay05 from "@/content/lessons/replays/decisions/05-streak-or-stabilise.json";

const answersOf = (s: Situation): Answers => ({ reroll: s.reroll, pairs: s.pairs, unitReady: s.unitReady, gold: s.gold === "lot", winStreak: s.winStreak });
const flip = (s: Situation, q: Question): Situation =>
  q === "gold" ? { ...s, gold: s.gold === "lot" ? "little" : "lot" } : { ...s, [q]: !s[q] };

describe("spend-or-save path", () => {
  it("gives the table's move and reason for every one of the 96 moments", () => {
    const all = allSituations();
    expect(all).toHaveLength(96);
    for (const s of all) expect(decide(walkPath(s.health, answersOf(s)).situation), situationKey(s)).toEqual(decide(s));
  });

  it("asks only questions whose answer can still change the move, in the band's order", () => {
    for (const s of allSituations()) {
      const { asked, situation } = walkPath(s.health, answersOf(s));
      const order = QUESTION_ORDER[s.health];
      expect(asked, situationKey(s)).toEqual(order.filter((q) => asked.includes(q)));
      // Each asked question flips the outcome for some answers to the later ones.
      for (const q of asked) {
        const later = allSituations().filter(
          (t) => t.health === s.health && asked.slice(0, asked.indexOf(q)).every((p) => answersOf(t)[p] === answersOf(s)[p]),
        );
        expect(later.some((t) => decide(flip(t, q)).reason !== decide(t).reason), `${situationKey(s)} ${q}`).toBe(true);
      }
      // A question not asked never changes the outcome, so "what would change it" never names one.
      for (const q of (["reroll", "pairs", "unitReady", "gold", "winStreak"] as Question[]).filter((q) => !asked.includes(q))) {
        expect(decide(flip(situation, q)), `${situationKey(s)} ${q}`).toEqual(decide(situation));
      }
      expect(whatWouldChange(situation)?.move ?? null).not.toBe(decide(situation).move);
    }
  });

  it("asks about a win streak only at high health, asks the board type first, and every band asks at least one question", () => {
    for (const health of HEALTH_BANDS_ORDER) {
      expect(QUESTION_ORDER[health].includes("winStreak")).toBe(health === "high");
      expect(QUESTION_ORDER[health][0]).toBe("reroll");
      const none: Answers = { reroll: false, pairs: false, unitReady: false, gold: false, winStreak: false };
      expect(walkPath(health, none).asked.length).toBeGreaterThan(0);
    }
  });
});


type Keyed = { correctOptionId?: string; bestOptionId?: string };
type Inputs = Omit<Situation, "gold"> & { gold: Situation["gold"] | "either" };

const lv = { reroll: false, unitReady: false, pairs: false, winStreak: false } as const;
const rr = { ...lv, reroll: true } as const;

/**
 * Advanced answer keys (lesson checks and worked situations, replay checks)
 * that sit inside the picture's moments: a reroll board at its level, or a
 * leveling board before its big roll at level 8 (any board at low health).
 * Each states the picture's inputs as the question gives them ("either" when
 * it leaves the gold out and the gold can't change the move), the key's
 * option, and the move that option is. Replay situations are checked the
 * same way in tests/lessons-replays.test.ts (TABLE).
 *
 * Left out, because the picture doesn't ask the fact that decides them: the
 * big roll itself (lesson 04 checks[1]: how far to roll at level 8), the
 * stage 2 level on a win streak (replay 03 r3 checks[1]), a reroll board
 * leaving its level (replay 04 r3 checks[0]), stage 5 (lesson 04 checks[2], replay 04 r1 checks[1], r2
 * checks[0], r3 checks[2]), moments after the big roll (lesson 05 checks[2],
 * replay 04 r1 checks[2], replay 05 r3 checks[2]), where a 5-cost board's big
 * roll happens (replay 04 r1 checks[0]), contests (replay 04 r2 checks[1]) and scouting
 * (lesson 05 checks[0], replay 05 r1 checks[2] and r3 checks[0]).
 */
const KEYS: Array<{ at: string; item: Keyed; pick: string; s: Inputs; move: Move }> = [
  { at: "decisions/01 checks[0]", item: lesson01.checks[0], pick: "a", s: { ...lv, health: "low", pairs: true, gold: "little" }, move: "roll" },
  { at: "decisions/01 checks[1]", item: lesson01.checks[1], pick: "b", s: { ...lv, health: "medium", pairs: true, gold: "lot" }, move: "level" },
  // Waiting for the augment round is not one of the picture's questions; with no pairs, no unit ready and little gold the picture holds too.
  { at: "decisions/01 checks[2]", item: lesson01.checks[2], pick: "c", s: { ...lv, health: "medium", gold: "little" }, move: "hold" },
  { at: "replays/01 r1 checks[0]", item: replay01.replays[0].checks[0], pick: "b", s: { ...lv, health: "low", unitReady: true, gold: "little" }, move: "level" },
  { at: "replays/01 r1 checks[1]", item: replay01.replays[0].checks[1], pick: "c", s: { ...lv, health: "medium", gold: "little" }, move: "hold" },
  { at: "replays/01 r1 checks[2]", item: replay01.replays[0].checks[2], pick: "a", s: { ...lv, health: "low", pairs: true, gold: "lot" }, move: "roll" },
  { at: "replays/01 r2 checks[0]", item: replay01.replays[1].checks[0], pick: "a", s: { ...lv, health: "high", unitReady: true, gold: "little" }, move: "level" },
  { at: "replays/01 r2 checks[1]", item: replay01.replays[1].checks[1], pick: "c", s: { ...lv, health: "low", pairs: true, unitReady: true, gold: "lot" }, move: "level-roll" },
  { at: "replays/01 r2 checks[2]", item: replay01.replays[1].checks[2], pick: "a", s: { ...lv, health: "low", gold: "lot" }, move: "level-roll" },
  { at: "replays/01 r3 checks[0]", item: replay01.replays[2].checks[0], pick: "b", s: { ...lv, health: "low", unitReady: true, gold: "lot" }, move: "level-roll" },
  { at: "replays/01 r3 checks[1]", item: replay01.replays[2].checks[1], pick: "a", s: { ...lv, health: "medium", unitReady: true, gold: "either" }, move: "level" },
  { at: "replays/01 r3 checks[2]", item: replay01.replays[2].checks[2], pick: "c", s: { ...lv, health: "low", gold: "lot" }, move: "level-roll" },
  // A 3-cost reroll board at its level 7 rolls for the 2-star carry.
  { at: "decisions/04 checks[0]", item: lesson04.checks[0], pick: "b", s: { ...rr, health: "medium", pairs: true, gold: "lot" }, move: "roll" },
  { at: "replays/04 r2 checks[2]", item: replay04.replays[1].checks[2], pick: "c", s: { ...rr, health: "medium", gold: "lot" }, move: "roll" },
  { at: "replays/04 r3 checks[1]", item: replay04.replays[2].checks[1], pick: "b", s: { ...lv, health: "medium", gold: "lot" }, move: "level" },
  { at: "decisions/05 protect-streak", item: lesson05.scenarios[0], pick: "roll-some", s: { ...rr, health: "high", pairs: true, winStreak: true, gold: "little" }, move: "roll" },
  { at: "decisions/05 cash-in", item: lesson05.scenarios[1], pick: "level-roll", s: { ...lv, health: "low", gold: "lot" }, move: "level-roll" },
  { at: "decisions/05 checks[1]", item: lesson05.checks[1], pick: "a", s: { ...lv, health: "low", gold: "lot" }, move: "level-roll" },
  { at: "replays/05 r2 checks[0]", item: replay05.replays[1].checks[0], pick: "b", s: { ...lv, health: "high", pairs: true, winStreak: true, gold: "either" }, move: "roll" },
  { at: "replays/05 r2 checks[2]", item: replay05.replays[1].checks[2], pick: "c", s: { ...lv, health: "high", gold: "little" }, move: "hold" },
];

describe("spend-or-save picture and the Advanced answer keys", () => {
  for (const { at, item, pick, s, move } of KEYS) {
    it(`${at}: the picture gives the key's move`, () => {
      expect(item.correctOptionId ?? item.bestOptionId, `${at} key changed: update this row`).toBe(pick);
      for (const gold of s.gold === "either" ? (["little", "lot"] as const) : [s.gold]) {
        const situation: Situation = { ...s, gold };
        expect(decide(situation).move, situationKey(situation)).toBe(move);
        // The picture's path lands on the same move.
        const answers: Answers = { reroll: s.reroll, pairs: s.pairs, unitReady: s.unitReady, gold: gold === "lot", winStreak: s.winStreak };
        expect(decide(walkPath(s.health, answers).situation).move, situationKey(situation)).toBe(move);
      }
    });
  }
});
