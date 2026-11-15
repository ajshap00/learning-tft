import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { getLevelling, roundKey } from "@/lib/levelling";
import { lossDamage, stageBaseDamage } from "@/lib/game/player-damage";
import { fightHit, knockedOutThisRound, orderKnockouts, playRound, raceHeadline, raceLevel, raceRound, RACE_ROUNDS, startRace, YOU, YOUR_FIGHT_SURVIVORS, type RaceState } from "@/lib/lessons/health-race";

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

describe("loss damage in the example game follows the game's rule", () => {
  it("costs the round's stage base plus 1 per enemy unit left", () => {
    expect(raceRound(1)).toEqual({ name: "2-1", stage: 2 });
    expect(fightHit(1)).toBe(stageBaseDamage(2) + YOUR_FIGHT_SURVIVORS);
    // Round 7 is 5-2: a stage 5 loss with 3 units left costs 10 + 3 = 13.
    expect(raceRound(7)).toEqual({ name: "5-2", stage: 5 });
    expect(fightHit(7)).toBe(13);
  });

  it("charges every scripted loser the stage base plus its units left", () => {
    const after = playRound(startRace(), true);
    for (const [name, hit] of Object.entries(after.hits)) {
      const left = hit - stageBaseDamage(2);
      expect(left, name).toBeGreaterThanOrEqual(1);
      expect(lossDamage(2, left)).toBe(hit);
    }
  });
});

describe("loss damage rule (data/rules.json)", () => {
  it("uses the stage bases 0, 2, 6, 7, 10, 12, 17, 150 plus 1 per unit", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(stageBaseDamage)).toEqual([0, 2, 6, 7, 10, 12, 17, 150]);
    expect(lossDamage(5, 3)).toBe(13);
    expect(lossDamage(9, 0)).toBe(150);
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

  it("headline says what to press first, then what each press did", () => {
    const start = startRace();
    expect(raceHeadline(start)).toBe("Press Win a fight or Lose a fight to play the first round.");
    const lost = playRound(start, false);
    expect(raceHeadline(lost)).toContain(`you lost ${fightHit(1)} health.`);
    expect(raceHeadline(lost)).toMatch(/Press Win a fight or Lose a fight for the next round\.$/);
    expect(raceHeadline(playRound(start, true))).toContain("you won, no health lost.");
  });

  it("names each player knocked out this round with their place", () => {
    const states = playOut(() => false);
    const withOut = states.find((s) => knockedOutThisRound(s).length > 0)!;
    const first = knockedOutThisRound(withOut)[0];
    expect(first.place).toBe(rules.players);
    expect(raceHeadline(withOut)).toContain(`out and finish${first.name === YOU ? "" : "es"} 8th.`);
    const end = states[states.length - 1];
    expect(raceHeadline(end)).toMatch(/^.*Game over: .* Press Start again to play another game\.$/);
  });
});

describe("player levels in the race", () => {
  const rows = getLevelling().normal;
  it("follow the levelling guide's usual rounds, never ahead of the fastest pace", () => {
    for (let round = 1; round <= RACE_ROUNDS.length; round++) {
      const now = roundKey(raceRound(round).name);
      const fastest = rows.filter((r) => roundKey(r.winning) <= now).pop()?.level ?? rows[0].level - 1;
      for (let i = 0; i < 8; i++) {
        const level = raceLevel(i, round);
        expect(level).toBeLessThanOrEqual(fastest);
        expect(level).toBeLessThanOrEqual(rules.maxLevel);
      }
    }
  });
  it("reach each level by its slowest usual round", () => {
    for (let round = 1; round <= RACE_ROUNDS.length; round++) {
      const now = roundKey(raceRound(round).name);
      const slowest = rows.filter((r) => roundKey(r.losing) <= now && roundKey(r.mixed) <= now).pop()?.level ?? rows[0].level - 1;
      for (let i = 0; i < 8; i++) expect(raceLevel(i, round)).toBeGreaterThanOrEqual(slowest);
    }
  });
  it("only rise as the rounds go on", () => {
    for (let i = 0; i < 8; i++) for (let round = 1; round <= RACE_ROUNDS.length; round++) expect(raceLevel(i, round)).toBeGreaterThanOrEqual(raceLevel(i, round - 1));
  });
});
