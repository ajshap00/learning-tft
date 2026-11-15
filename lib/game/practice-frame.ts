import rules from "@/data/rules.json";
import { getLevelling } from "@/lib/levelling";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { stageRounds, withResults } from "./stage-rounds";

/**
 * The frame around a practice round (lesson Try it): the stage bar, your
 * health and every row of the player list, built from the round's own
 * starting moment instead of the fixed game screen picture, so a level 2
 * board is not shown at round 4-2 beside a level 6 "you". Pure and safe in
 * the browser. Numbers come from data/rules.json and data/levelling.json; the
 * other players stay the picture's made-up players, moved to the same point
 * of the game. Nothing here reads a live game.
 */
export type PracticeFrame = {
  /** "3-3". Left out: the round after the usual round for the level (`stageForLevel`). */
  stage?: string;
  /** Your health. Left out: the picture's own health, moved to this stage (`healthAt`). */
  health?: number;
  /** The fights already played this stage were lost (a loss streak), not won. */
  lost?: boolean;
};

/** Rounds in a stage: stage 1's opening rounds, then the longest of the carousel and monster rounds. */
function roundsIn(stage: number): number {
  return stage === 1 ? rules.stageOneRounds : Math.max(rules.carouselRound, rules.monsterRound);
}

/** The round after "2-1": "2-2"; after a stage's last round, the next stage's first. */
export function nextRound(round: string): string {
  const [stage, r] = round.split("-").map(Number);
  return r >= roundsIn(stage) ? `${stage + 1}-1` : `${stage}-${r + 1}`;
}

/**
 * The round a player usually plays at `level`: the round after the one they
 * reach it (data/levelling.json "mixed" column, its first round). Below the
 * guide's first level it counts stage 1's free experience: the first level
 * up comes after round 1-1, then each round gives `passiveXpPerRound`.
 */
export function stageForLevel(level: number): string {
  const rows = getLevelling().normal;
  const row = rows.find((r) => r.level === level) ?? (level > rows[rows.length - 1].level ? rows[rows.length - 1] : undefined);
  if (row) return nextRound(row.mixed.split(" or ")[0]);
  // Stage 1: level 2 after the first round, then free experience each round.
  let have = 1;
  let xp = 0;
  let round = `1-1`;
  for (let i = 0; i < 20 && have < level; i++) {
    xp += rules.passiveXpPerRound;
    const need = (rules as Record<string, unknown>)[`xpToLevel${have + 1}`];
    if (typeof need === "number" && xp >= need) {
      xp -= need;
      have++;
    }
    round = nextRound(round);
  }
  return round;
}

/** The share of a full stage 4's damage taken by the start of `stage` (stage 1 takes none), from the base damage per stage. */
function damageShare(stage: number): number {
  const bases = rules.playerDamageBaseByStage;
  const upTo = (s: number) => bases.slice(0, Math.max(0, Math.min(s, bases.length))).reduce((a, b) => a + b, 0);
  const full = upTo(4);
  // Past stage 4 the made-up players keep their stage 4 health, so none drops out of the list.
  return full > 0 ? Math.min(1, upTo(stage) / full) : 1;
}

/** A made-up player's health at `stage`: the picture's health (a stage 4 moment), with that much less damage taken. */
export function healthAt(pictureHealth: number, stage: number): number {
  const lost = rules.startingHealth - pictureHealth;
  return Math.max(1, Math.round(rules.startingHealth - lost * damageShare(stage)));
}

/**
 * The picture with its frame moved to the practice round's moment: the stage
 * and its round icons (played fights won, or lost with `lost`), the streak
 * pill, your row at `level` and `health`, and the other players at the same
 * point of the game (their health moved to the stage, their levels kept as far
 * from yours as the picture has them). Your row's level follows the round as
 * you buy experience (components/game/GameScreen).
 */
export function framePractice(screen: DemoScreen, level: number, frame: PracticeFrame = {}): DemoScreen {
  const stage = frame.stage ?? stageForLevel(level);
  const stageNumber = Number(stage.split("-")[0]);
  const plain = stageRounds(stage);
  const result = frame.lost ? ("lost" as const) : ("won" as const);
  // Fights against other players already played this stage (monster rounds count toward no streak).
  const played = plain.filter((r) => r.when === "past" && (r.kind === "fight" || r.kind === "augment")).map((r) => r.name);
  const rounds = withResults(plain, Object.fromEntries(played.map((name) => [name, result])));
  const you = screen.players.find((p) => p.you);
  const yourHealth = frame.health ?? healthAt(you?.health ?? rules.startingHealth, stageNumber);
  const shift = level - (you?.level ?? level);
  const moved = screen.players.map((p) =>
    p.you
      ? { ...p, health: yourHealth, level }
      : { ...p, health: healthAt(p.health, stageNumber), level: Math.min(rules.maxLevel, Math.max(1, p.level + shift)) },
  );
  // The next opponent: the player just under you in the list (sorted by health, highest first), or just above when you are last.
  const order = [...moved].sort((a, b) => b.health - a.health);
  const at = order.findIndex((p) => p.you);
  const next = order[at + 1] ?? order[at - 1];
  return {
    ...screen,
    stage,
    rounds,
    level,
    winStreak: played.length,
    streakKind: result === "lost" ? "loss" : "win",
    players: moved.map((p) => ({ ...p, next: p === next })),
  };
}
