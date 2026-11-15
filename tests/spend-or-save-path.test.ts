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
  type Question,
  type Situation,
} from "@/lib/lessons/spend-or-save";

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
