import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { fightHit, orderKnockouts, playRound, startRace, YOU, type RaceState } from "@/lib/lessons/health-race";

function playOut(choose: (state: RaceState) => boolean): RaceState[] {
  const states = [startRace()];
  while (!states[states.length - 1].over && states.length < 60) states.push(playRound(states[states.length - 1], choose(states[states.length - 1])));
  return states;
}

const you = (s: RaceState) => s.players.find((p) => p.name === YOU)!;

describe("health race (lesson 1 player list)", () => {
  it("starts with eight players at full health and an opponent", () => {
    const s = startRace();
    expect(s.players).toHaveLength(rules.players);
    expect(s.players.every((p) => p.health === rules.startingHealth && p.place === null)).toBe(true);
    expect(s.opponent).not.toBeNull();
    expect(s.opponent).not.toBe(YOU);
  });

  it("costs you health only when you lose your fight", () => {
    const start = startRace();
    expect(you(playRound(start, true)).health).toBe(rules.startingHealth);
    const lost = playRound(start, false);
    expect(you(lost).health).toBe(rules.startingHealth - fightHit(1));
    expect(lost.hits[YOU]).toBe(fightHit(1));
  });

  it("damages your opponent when you win", () => {
    const start = startRace();
    const won = playRound(start, true);
    expect(won.hits[start.opponent!]).toBe(fightHit(1));
  });

  for (const [label, choose] of [
    ["always winning", () => true],
    ["always losing", () => false],
    ["alternating", (s: RaceState) => s.round % 2 === 0],
  ] as const) {
    it(`ends with places 8th to 1st, each once (${label})`, () => {
      const states = playOut(choose);
      const end = states[states.length - 1];
      expect(end.over).toBe(true);
      expect(end.players.map((p) => p.place).sort((a, b) => a! - b!)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      // Knocked-out players sit at 0 health; the winner has health left.
      for (const p of end.players) expect(p.place === 1 ? p.health > 0 : p.health === 0).toBe(true);
      // Places are handed out from the bottom: the first knocked out finishes 8th.
      const firstOut = states.find((s) => s.players.some((p) => p.place !== null))!;
      expect(Math.max(...firstOut.players.map((p) => p.place ?? 0))).toBe(rules.players);
    });
  }

  it("knocks you out when you keep losing, then plays on without an opponent for you", () => {
    const states = playOut(() => false);
    const out = states.find((s) => you(s).place !== null)!;
    expect(you(out).health).toBe(0);
    expect(out.opponent).toBeNull();
  });

  it("does nothing once the game is over", () => {
    const states = playOut(() => true);
    const end = states[states.length - 1];
    expect(playRound(end, true)).toBe(end);
  });
});

describe("same-round knock-outs", () => {
  it("places whoever fell less far below 0 higher, then whoever had more health before the round", () => {
    const order = orderKnockouts([
      { name: "A", before: 10, after: -2 },
      { name: "B", before: 4, after: -8 },
      { name: "C", before: 20, after: -2 },
      { name: "D", before: 6, after: -1 },
    ]).map((k) => k.name);
    // Worst place first: B fell furthest, then A and C tie at -2 (A had less health before), D fell least far.
    expect(order).toEqual(["B", "A", "C", "D"]);
  });

  it("a player with more health before the round can still place lower if they fell further", () => {
    expect(orderKnockouts([{ name: "Healthy", before: 20, after: -15 }, { name: "Low", before: 5, after: -1 }]).map((k) => k.name)).toEqual(["Healthy", "Low"]);
  });
});
