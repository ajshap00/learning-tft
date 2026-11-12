import rules from "@/data/rules.json";

/**
 * The made-up game behind the first lesson's player list: eight players lose
 * health round by round; a player at 0 is knocked out and finishes in the
 * place that is left (8th first, then 7th ...); the last one standing is 1st.
 * The player chooses whether they win or lose their own fight each round; the
 * other players' losses come from a fixed script. Every damage number is an
 * example, not the game's real damage. Players knocked out in the same round
 * are placed by the game's rule (`orderKnockouts`).
 */
export type RacePlayer = {
  name: string;
  health: number;
  you: boolean;
  /** Finishing place once knocked out (or 1 for the last one standing), else null. */
  place: number | null;
};

export type RaceState = {
  /** Rounds played so far. */
  round: number;
  players: RacePlayer[];
  /** Health lost in the round just played, by name. */
  hits: Record<string, number>;
  /** The opponent you fight in the next round, or null when you are out or the game is over. */
  opponent: string | null;
  over: boolean;
};

export const YOU = "You";
const OPPONENTS = ["Player 2", "Player 3", "Player 4", "Player 5", "Player 6", "Player 7", "Player 8"];

/**
 * Health each other player loses in rounds 1 to 10 when they lose a fight
 * (0 = they won), in the order of OPPONENTS. Ignored for your own opponent,
 * whose result is your fight's. Made up.
 */
const SCRIPT: number[][] = [
  [4, 0, 6, 0, 8, 10, 20],
  [0, 8, 10, 12, 0, 15, 25],
  [10, 14, 0, 18, 20, 0, 30],
  [12, 0, 18, 0, 22, 25, 25],
  [0, 16, 20, 25, 0, 30, 0],
  [15, 18, 0, 20, 25, 20, 0],
  [18, 0, 22, 25, 25, 0, 0],
  [0, 20, 24, 0, 0, 0, 0],
  [20, 24, 0, 0, 0, 0, 0],
  [21, 0, 0, 0, 0, 0, 0],
];
/** After the script: every other player still in loses this much a round, so the game always ends. */
const LATE_HIT = 30;

/** Health lost in one fight in round `round` (1 = first): grows as the game goes on. Made up. */
export function fightHit(round: number): number {
  return 6 + 2 * round;
}

export type Knockout = { name: string; before: number; after: number };

/**
 * Players knocked out in the same round, worst place first (data/rules.json
 * `knockoutTieOrder`): whoever ended further below 0 places lower; if that is
 * equal, whoever had less health before the round; the game then picks at
 * random, which this example replaces with list order.
 */
export function orderKnockouts(fallen: Knockout[]): Knockout[] {
  return [...fallen].sort((a, b) => a.after - b.after || a.before - b.before);
}

function nextOpponent(players: RacePlayer[], round: number): string | null {
  const you = players.find((p) => p.you);
  const left = players.filter((p) => !p.you && p.place === null);
  if (!you || you.place !== null || left.length === 0) return null;
  return left[round % left.length].name;
}

export function startRace(): RaceState {
  const players: RacePlayer[] = [YOU, ...OPPONENTS].map((name) => ({
    name,
    health: rules.startingHealth,
    you: name === YOU,
    place: null,
  }));
  return { round: 0, players, hits: {}, opponent: nextOpponent(players, 0), over: false };
}

/** Plays one round. `youWin` is your own fight's result (ignored once you are out). */
export function playRound(state: RaceState, youWin: boolean): RaceState {
  if (state.over) return state;
  const round = state.round + 1;
  const script = SCRIPT[round - 1];
  const youIn = state.players.some((p) => p.you && p.place === null);
  const hits: Record<string, number> = {};
  /** The full hit, which can take a player below 0 (shown hits stop at 0). */
  const raw: Record<string, number> = {};

  for (const p of state.players) {
    if (p.place !== null) continue;
    let hit = 0;
    if (p.you) hit = youWin ? 0 : fightHit(round);
    else if (youIn && p.name === state.opponent) hit = youWin ? fightHit(round) : 0;
    else hit = script ? (script[OPPONENTS.indexOf(p.name)] ?? 0) : LATE_HIT;
    if (hit > 0) {
      raw[p.name] = hit;
      hits[p.name] = Math.min(hit, p.health);
    }
  }

  const alive = state.players.filter((p) => p.place === null).length;
  const fallen = orderKnockouts(
    state.players
      .filter((p) => p.place === null && (raw[p.name] ?? 0) >= p.health)
      .map((p) => ({ name: p.name, before: p.health, after: p.health - raw[p.name] })),
  ).map((k) => state.players.find((p) => p.name === k.name)!);
  // If everyone left would fall at once, the healthiest survives with 1 health so there is a winner.
  if (fallen.length === alive) {
    const last = fallen.pop()!;
    hits[last.name] = last.health - 1;
  }
  const places = new Map(fallen.map((p, i) => [p.name, alive - i]));

  let players = state.players.map((p) => {
    const hit = hits[p.name] ?? 0;
    return { ...p, health: Math.max(rules.eliminatedAtHealth, p.health - hit), place: places.get(p.name) ?? p.place };
  });
  const left = players.filter((p) => p.place === null);
  const over = left.length <= 1;
  if (over) players = players.map((p) => (p.place === null ? { ...p, place: 1 } : p));

  return { round, players, hits, opponent: over ? null : nextOpponent(players, round), over };
}
