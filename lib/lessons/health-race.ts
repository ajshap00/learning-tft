import rules from "@/data/rules.json";
import { lossDamage } from "@/lib/game/player-damage";
import { ordinal } from "@/lib/format";
import { getLevelling, roundKey, type LevelRow } from "@/lib/levelling";

/**
 * The made-up game behind the first lesson's player list: eight players lose
 * health round by round; a player at 0 is knocked out and finishes in the
 * place that is left (8th first, then 7th ...); the last one standing is 1st.
 * The player chooses whether they win or lose their own fight each round; the
 * other players' results come from a fixed script. The fights are made up,
 * but what a loss costs follows the game's rule: the stage's base damage plus
 * 1 per enemy unit left standing (`lossDamage`). Players knocked out in the
 * same round are placed by the game's rule (`orderKnockouts`).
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
 * The stage-round each race round stands for: two fights a stage from 2-1,
 * so the example game reaches the late stages in a few presses. Stage 8's
 * base damage knocks out anyone who loses, so the game is over by then.
 */
export const RACE_ROUNDS = ["2-1", "2-5", "3-2", "3-5", "4-2", "4-5", "5-2", "5-5", "6-2", "6-5", "7-2", "7-5", "7-6", "8-1", "8-2", "8-3", "8-5", "8-6"];

/** The stage-round name and stage number of race round `round` (1 = first). */
export function raceRound(round: number): { name: string; stage: number } {
  const name = RACE_ROUNDS[Math.min(Math.max(round, 1), RACE_ROUNDS.length) - 1];
  return { name, stage: Number(name.split("-")[0]) };
}

/** A leveling pace: one of the timing columns in data/levelling.json. */
export type LevelPace = keyof Omit<LevelRow, "level">;

/** Each player's leveling pace, in the order You, then OPPONENTS (made up, so the levels differ a little). */
const PACES: LevelPace[] = ["mixed", "winning", "losing", "mixed", "winning", "losing", "mixed", "losing"];

/**
 * Player `index`'s level at race round `round`: the highest level whose usual
 * round on that player's pace has come (data/levelling.json `normal` rows, the
 * first round of a range). Before the first row's round, one level below it.
 */
export function raceLevel(index: number, round: number): number {
  const rows = getLevelling().normal;
  const pace = PACES[index] ?? "mixed";
  let level = rows[0].level - 1;
  if (round < 1) return level;
  const now = roundKey(raceRound(round).name);
  for (const row of rows) if (roundKey(row[pace]) <= now) level = row.level;
  return level;
}

/**
 * Enemy units left standing when each other player loses in rounds 1 to 12
 * (0 = they won), in the order of OPPONENTS. Ignored for your own opponent,
 * whose result is your fight's. The fights are made up; the damage they cost
 * follows the game's rule (`lossDamage`).
 */
const SCRIPT: number[][] = [
  [2, 0, 3, 0, 4, 5, 6],
  [0, 3, 4, 4, 0, 5, 7],
  [3, 4, 0, 5, 5, 0, 7],
  [4, 0, 5, 0, 6, 6, 7],
  [0, 4, 5, 6, 0, 7, 7],
  [4, 5, 0, 6, 6, 6, 7],
  [5, 0, 6, 6, 6, 0, 7],
  [0, 6, 6, 0, 7, 7, 7],
  [6, 6, 0, 7, 7, 7, 7],
  [6, 0, 7, 7, 7, 7, 7],
  [0, 7, 7, 7, 7, 7, 7],
  [7, 7, 7, 7, 7, 7, 7],
];
/** After the script: every other player still in loses with this many enemy units left, so the game always ends. */
const LATE_SURVIVORS = 7;
/** Units left standing on the winning side of your own fight (made up). */
export const YOUR_FIGHT_SURVIVORS = 3;

/** Health lost in your own fight in round `round` (1 = first): the stage's base damage plus the units left standing. */
export function fightHit(round: number): number {
  return lossDamage(raceRound(round).stage, YOUR_FIGHT_SURVIVORS);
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
    else {
      const left = script ? (script[OPPONENTS.indexOf(p.name)] ?? 0) : LATE_SURVIVORS;
      hit = left > 0 ? lossDamage(raceRound(round).stage, left) : 0;
    }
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

/** Players knocked out in the round just played, worst place first. */
export function knockedOutThisRound(state: RaceState): { name: string; place: number }[] {
  return state.players
    .filter((p) => p.place !== null && p.health <= rules.eliminatedAtHealth && state.hits[p.name] !== undefined)
    .map((p) => ({ name: p.name, place: p.place! }))
    .sort((a, b) => b.place - a.place);
}

/**
 * One plain line over the player list: what the last press did and what to
 * press next. Before any press it says no fight has happened yet.
 */
export function raceHeadline(state: RaceState): string {
  const you = state.players.find((p) => p.you)!;
  // The lesson's picture task already says which buttons to press, so the first line only sets the scene.
  if (state.round === 0) return "No fights yet.";
  const at = `Round ${raceRound(state.round).name}`;
  const out = knockedOutThisRound(state);
  const outLine = out.map((p) => `${p.name === YOU ? "You are" : `${p.name} is`} knocked out and ${p.name === YOU ? "finish" : "finishes"} ${ordinal(p.place)}.`).join(" ");
  if (state.over) {
    const winner = state.players.find((p) => p.place === 1)!;
    return `${outLine ? `${outLine} ` : ""}Game over: ${winner.name === YOU ? "you are" : `${winner.name} is`} the last one standing. Press Start again to play another game.`;
  }
  const others = Object.keys(state.hits).filter((name) => name !== YOU).length;
  const othersLine = others === 0 ? "No one else lost health." : `${others} other ${others === 1 ? "player" : "players"} lost health.`;
  if (you.place !== null) {
    const justOut = out.some((p) => p.name === YOU);
    return `${justOut ? "" : `${at}: `}${outLine || othersLine} Press Next round to see who wins.`;
  }
  const lost = state.hits[YOU];
  const yours = lost ? `you lost ${lost} health.` : "you won, no health lost.";
  return `${at}: ${yours} ${outLine || othersLine} Press Win a fight or Lose a fight for the next round.`;
}
