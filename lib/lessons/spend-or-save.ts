/**
 * The "Spend or save?" decision table, shared by the lesson picture and the
 * spend-or-save quiz. A made-up moment (health band, pairs on the bench, a
 * strong unit waiting, how much gold, a long win streak) gives exactly one
 * suggested move with its reason. Study material only: nothing here reads a
 * live game. Health bands are a teaching simplification (config/quiz.ts).
 *
 * The rules, from the lesson:
 * - Low health: act now, never hold. With a lot of gold, level and roll
 *   (roll only when pairs are what you need and no unit is waiting). With a
 *   little gold, roll for your pairs, or level when a unit waits and you hold
 *   no pairs; with neither, roll anyway rather than sit still.
 * - Medium health: roll when you hold pairs (level and roll when a unit also
 *   waits and you have a lot of gold); level when a unit waits; otherwise hold
 *   and let pairs arrive.
 * - High health: hold, unless you are keeping a long win streak alive (level
 *   when a unit waits; roll when you hold pairs or have gold above the top
 *   interest step; with none of these a roll or level buys little, so hold)
 *   or you have gold above the top interest step to spend: on experience when
 *   a unit waits, else on a slow roll when you hold pairs (interest stays at
 *   its most, since only gold that earns none is spent).
 *
 * The table reads one round on its own and knows nothing of the round number.
 * Timing is the lesson's job, not the table's: the round before an augment
 * round, with health to spare and a board holding its own, waiting one round
 * to see the card can beat the table's level (the advanced quiz's
 * "wait-for-the-4-2-augment"). So the spend-or-save quiz states that no
 * augment round comes next, and the lesson text says when the table's move
 * waits a round. Adding the round as a sixth input was left out on purpose:
 * it would double the moments and the picture's path.
 *
 * The lesson picture walks the same table as a short path (`walkPath`): your
 * health first, then only the yes/no questions that can still change the move,
 * in a fixed order per health band. Which questions show is worked out from
 * the table itself, so the path and the table cannot disagree.
 */

import rules from "@/data/rules.json";

export type HealthBand = "high" | "medium" | "low";
export type GoldAmount = "little" | "lot";
export type Move = "hold" | "level" | "roll" | "level-roll";

export type Situation = {
  health: HealthBand;
  /** Several pairs on the bench, each one copy short of an upgrade. */
  pairs: boolean;
  /** A strong unit on the bench, ready to go on the board when you level. */
  unitReady: boolean;
  /** "lot" means more than you need for the top interest step. */
  gold: GoldAmount;
  /** On a long win streak. */
  winStreak: boolean;
};

export const HEALTH_BANDS_ORDER: readonly HealthBand[] = ["high", "medium", "low"];
export const MOVES: readonly Move[] = ["hold", "level", "roll", "level-roll"];

export const MOVE_WORDS: Record<Move, string> = {
  hold: "Hold",
  level: "Level up",
  roll: "Roll",
  "level-roll": "Level and roll",
};

export const HEALTH_WORDS: Record<HealthBand, string> = { high: "High", medium: "Medium", low: "Low" };

type RuleId =
  | "low-both"
  | "low-roll-pairs"
  | "low-level-unit"
  | "low-roll-anyway"
  | "mid-both"
  | "mid-roll"
  | "mid-level"
  | "mid-wait"
  | "high-streak-roll"
  | "high-streak-spare"
  | "high-streak-hold"
  | "high-streak-level"
  | "high-spare-xp"
  | "high-spare-roll"
  | "high-hold";

/** One sentence per rule, in the coach voice: what to do and why. */
const REASONS: Record<RuleId, string> = {
  "low-both":
    "Your health is low and you have plenty of gold, so level for the sure extra unit and then roll for upgrades, because holding gold now only costs more health.",
  "low-roll-pairs":
    "Your health is low and your bench holds several pairs, so roll now: finding those last copies is the quickest way to a stronger board.",
  "low-level-unit":
    "Your health is low and gold is short, so take the sure gain: level and put the strong unit from your bench on the board.",
  "low-roll-anyway":
    "Your health is low, so sitting still isn't an option; roll for upgrades now, because saved gold is no use once you're knocked out.",
  "mid-both":
    "You hold pairs, a strong unit is ready for the board and you have lots of gold, so level to add the unit and roll for the pairs.",
  "mid-roll": "With medium health and several pairs on the bench, rolling has a good chance of finding the copies you need.",
  "mid-level": "With medium health and a strong unit ready for the board, leveling is a sure gain, because that unit makes your board better at once.",
  "mid-wait":
    "With medium health, no pairs and nothing to add, a roll or a level would buy little, so hold and let pairs arrive from the shop.",
  "high-streak-roll":
    "Your health is high, but a long win streak is worth keeping, and with pairs on the bench and nothing to add, a few rolls for upgrades help more than a level.",
  "high-streak-spare":
    "Your health is high, but a long win streak is worth keeping, so roll a little with the gold above the top interest step and your interest stays at its most.",
  "high-streak-hold":
    "You're on a long win streak, but with no pairs, nothing to add and no spare gold, a roll or a level would buy little. Your high health can pay if the streak ends.",
  "high-streak-level": "Your health is high, but a long win streak is worth keeping, so level and add the strong unit from your bench.",
  "high-spare-xp":
    "Your health is high and you have gold above the top interest step, so spend that spare on experience and add the strong unit from your bench.",
  "high-spare-roll":
    "Your health is high and you hold pairs, so slow roll only the gold above the top interest step: you look for copies and your interest stays at its most.",
  "high-hold": "Your health is high, so you can let it pay for a few losses while your gold keeps earning interest.",
};

/** The rule that decides a situation, in the order the lesson gives them. */
function ruleFor(s: Situation): RuleId {
  if (s.health === "low") {
    if (s.gold === "lot") return s.pairs && !s.unitReady ? "low-roll-pairs" : "low-both";
    if (s.pairs) return "low-roll-pairs";
    return s.unitReady ? "low-level-unit" : "low-roll-anyway";
  }
  if (s.health === "medium") {
    if (s.pairs && s.unitReady && s.gold === "lot") return "mid-both";
    if (s.pairs) return "mid-roll";
    return s.unitReady ? "mid-level" : "mid-wait";
  }
  if (s.winStreak) {
    if (s.unitReady) return "high-streak-level";
    if (s.pairs) return "high-streak-roll";
    return s.gold === "lot" ? "high-streak-spare" : "high-streak-hold";
  }
  if (s.gold === "lot" && s.unitReady) return "high-spare-xp";
  return s.gold === "lot" && s.pairs ? "high-spare-roll" : "high-hold";
}

const RULE_MOVE: Record<RuleId, Move> = {
  "low-both": "level-roll",
  "low-roll-pairs": "roll",
  "low-level-unit": "level",
  "low-roll-anyway": "roll",
  "mid-both": "level-roll",
  "mid-roll": "roll",
  "mid-level": "level",
  "mid-wait": "hold",
  "high-streak-roll": "roll",
  "high-streak-spare": "roll",
  "high-streak-hold": "hold",
  "high-streak-level": "level",
  "high-spare-xp": "level",
  "high-spare-roll": "roll",
  "high-hold": "hold",
};

export type Decision = { move: Move; reason: string };

export function decide(s: Situation): Decision {
  const rule = ruleFor(s);
  return { move: RULE_MOVE[rule], reason: REASONS[rule] };
}

/**
 * True when the lesson gives one clear answer. With both pairs and a strong
 * unit waiting, levelling and rolling are both defensible unless the table
 * says to do both, so the quiz leaves those moments out (the picture still
 * shows them with the table's suggestion).
 */
export function isClearCut(s: Situation): boolean {
  return !(s.pairs && s.unitReady) || decide(s).move === "level-roll";
}

/** Every made-up moment the controls can set, in a fixed order. */
export function allSituations(): Situation[] {
  const out: Situation[] = [];
  for (const health of HEALTH_BANDS_ORDER)
    for (const pairs of [true, false])
      for (const unitReady of [true, false])
        for (const gold of ["little", "lot"] as GoldAmount[])
          for (const winStreak of [true, false]) out.push({ health, pairs, unitReady, gold, winStreak });
  return out;
}

/** A short stable key ("high-p-u-lot-s"), for quiz question keys. */
export function situationKey(s: Situation): string {
  return [s.health, s.pairs ? "p" : "np", s.unitReady ? "u" : "nu", s.gold, s.winStreak ? "s" : "ns"].join("-");
}

/** The situation in plain words, for captions and quiz context. */
export function describeSituation(s: Situation): string {
  const bench = [s.pairs ? "several pairs on the bench" : "no pairs on the bench", s.unitReady ? "a strong unit ready for the board" : "no strong unit to add"];
  const gold = s.gold === "lot" ? "more gold than the top interest step needs" : "a little gold";
  const streak = s.winStreak ? ", and you're on a long win streak" : "";
  return `${HEALTH_WORDS[s.health]} health, ${bench.join(", ")}, ${gold}${streak}.`;
}

/** One change to the moment, and the move it would give. */
export type Change = { text: string; move: Move };

const FLIPS: Array<{ apply: (s: Situation) => Situation; text: (s: Situation) => string }> = [
  {
    apply: (s) => ({ ...s, health: s.health === "low" ? "medium" : s.health === "medium" ? "low" : "medium" }),
    text: (s) => (s.health === "low" ? "If your health were medium" : s.health === "medium" ? "If your health dropped to low" : "If your health dropped to medium"),
  },
  { apply: (s) => ({ ...s, pairs: !s.pairs }), text: (s) => (s.pairs ? "Without the pairs" : "With several pairs") },
  { apply: (s) => ({ ...s, unitReady: !s.unitReady }), text: (s) => (s.unitReady ? "With no strong unit to add" : "With a strong unit ready for the board") },
  {
    apply: (s) => ({ ...s, gold: s.gold === "lot" ? "little" : "lot" }),
    text: (s) => (s.gold === "lot" ? `With ${rules.maxInterestGold} gold or less` : `With more than ${rules.maxInterestGold} gold`),
  },
  { apply: (s) => ({ ...s, winStreak: !s.winStreak }), text: (s) => (s.winStreak ? "Without the win streak" : "On a long win streak") },
];

/**
 * The first single change (health, pairs, unit, gold, streak, in that order)
 * that gives a different move, or null when no one change would.
 */
export function whatWouldChange(s: Situation): Change | null {
  const now = decide(s).move;
  for (const flip of FLIPS) {
    const move = decide(flip.apply(s)).move;
    if (move !== now) return { text: flip.text(s), move };
  }
  return null;
}

/** A yes/no question on the picture's path; "gold" asks for more gold than the top interest step needs. */
export type Question = "winStreak" | "unitReady" | "pairs" | "gold";
export type Answers = Record<Question, boolean>;

/**
 * The order each health band asks its questions in. High health starts from
 * the win streak, the one reason it spends; medium asks about pairs first,
 * because pairs decide it before a waiting unit does; low starts from gold,
 * which picks between rolling and levelling and rolling.
 */
export const QUESTION_ORDER: Record<HealthBand, readonly Question[]> = {
  high: ["winStreak", "unitReady", "pairs", "gold"],
  medium: ["pairs", "unitReady", "gold"],
  low: ["gold", "pairs", "unitReady"],
};

const QUESTIONS: readonly Question[] = ["pairs", "unitReady", "gold", "winStreak"];

export function situationOf(health: HealthBand, a: Answers): Situation {
  return { health, pairs: a.pairs, unitReady: a.unitReady, gold: a.gold ? "lot" : "little", winStreak: a.winStreak };
}

/** Every full set of answers that agrees with the ones already fixed. */
function completions(fixed: Partial<Answers>): Answers[] {
  let out: Partial<Answers>[] = [fixed];
  for (const q of QUESTIONS) if (fixed[q] === undefined) out = out.flatMap((a) => [{ ...a, [q]: true }, { ...a, [q]: false }]);
  return out as Answers[];
}

export type Path = {
  /** The questions to show, in order: only those that can still change the move. */
  asked: Question[];
  /** The moment the path describes: asked answers as given, every other answer "no". */
  situation: Situation;
};

/**
 * Walk the table as a path for this health and these answers. A question is
 * asked only while the move is still open and only if its answer can change
 * the rule for some answers still to come; the walk stops once the rule is
 * settled. Answers to questions not asked never change the outcome.
 */
export function walkPath(health: HealthBand, answers: Answers): Path {
  const rule = (a: Answers) => ruleFor(situationOf(health, a));
  const asked: Question[] = [];
  const fixed: Partial<Answers> = {};
  for (const q of QUESTION_ORDER[health]) {
    const open = completions(fixed);
    if (new Set(open.map(rule)).size === 1) break;
    if (!open.some((a) => rule(a) !== rule({ ...a, [q]: !a[q] }))) continue;
    asked.push(q);
    fixed[q] = answers[q];
  }
  const none: Answers = { winStreak: false, unitReady: false, pairs: false, gold: false };
  return { asked, situation: situationOf(health, { ...none, ...fixed }) };
}
