/**
 * The "Spend or save?" decision table, shared by the lesson picture and the
 * spend-or-save quiz. A made-up moment (health band, board type, pairs on the
 * bench, a strong unit ready for the board, how much gold, a long win streak)
 * gives exactly one suggested move with its reason. Study material only:
 * nothing here reads a live game. Health bands are a teaching simplification
 * (config/quiz.ts).
 *
 * The rules, from the lesson and docs/rules/spending.md (owner, 2026-11-15:
 * gold above the top interest step is not disposable; early rolls need a
 * purpose):
 * - Low health: act now, never hold. A board that stays at its level on
 *   purpose (a reroll board) rolls down there. A leveling board with a lot of
 *   gold levels and rolls (roll only when pairs are what you need and no unit
 *   is ready); with a little gold, it rolls for its pairs, or levels when a
 *   unit is ready and it holds no pairs; with neither, it rolls anyway rather
 *   than sit still.
 * - A reroll board with health to spare: slow roll the gold above the top
 *   interest step each round at its level; with less, hold and build back up,
 *   except on a long win streak with pairs at high health, where a roll or two
 *   for the pairs can keep the streak (spending rule 4). The reasons add the
 *   two roll-downs the table can't see, both while the carry is still 1-star:
 *   the plan's window ending, and a 3-cost board that has just reached its
 *   level (spending rule 3). The quiz rules both out by saying the carry is
 *   already 2-star.
 * - A leveling board (most boards: level on pace, big roll at level 8, or 9
 *   for a 5-cost carry),
 *   before that big roll:
 *   - Medium health: level when a strong unit is ready (once the level is
 *     due, or a round early with gold above the top step); otherwise gold above
 *     the top interest step goes toward the next level or stays saved for the
 *     big roll, and below it, hold. Pairs of early units don't call for a
 *     roll: they often finish at the big roll. The reasons say a roll or two
 *     fits only for pairs of units the final board keeps, or to keep a long
 *     win streak, since the path asks neither at medium health.
 *   - High health: on a long win streak, level when a unit is ready (once the
 *     level is due on the winning timings, or a round early with gold above
 *     the top step), spend a
 *     roll or two when pairs could finish upgrades that keep the streak, put
 *     gold above the top step toward the next level, or hold. Off a streak,
 *     level with gold above the top step or a strong unit ready (once the
 *     level is due), otherwise hold.
 *   The table can't see level pace (spending rule 2), so the reasons for
 *   leveling and holding name it: level when the next level is due, even
 *   below the top step.
 *   Once a leveling board is at level 8 and has done its big roll, it rolls
 *   there like a board at its level; the table does not cover that moment.
 *
 * The table reads one round on its own and knows nothing of the round number.
 * Timing is the lesson's job, not the table's: the round before an augment
 * round, with health to spare and a board holding its own, waiting one round
 * to see the card can beat the table's level (the advanced quiz's
 * "wait-for-the-4-2-augment"). So the spend-or-save quiz states that no
 * augment round comes next, and the lesson text says when the table's move
 * waits a round. Adding the round as an input was left out on purpose: it
 * would double the moments and the picture's path.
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
  /** The board stays at a low level on purpose and rolls there for its cheap units (a reroll board); false for a board that levels up as usual. */
  reroll: boolean;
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
  | "low-reroll"
  | "reroll-slow"
  | "reroll-build"
  | "reroll-streak-roll"
  | "mid-level"
  | "mid-tempo"
  | "mid-save"
  | "high-streak-roll"
  | "high-streak-spare"
  | "high-streak-hold"
  | "high-streak-level"
  | "high-spare-xp"
  | "high-spare-tempo"
  | "high-unit-level"
  | "high-hold";

const TOP = rules.maxInterestGold;

/**
 * Pairs at medium health on a leveling board: the table doesn't ask whose
 * pairs they are or about a streak (QUESTION_ORDER), so the reason names the
 * condition (spending rule 4 and "Early rolls need a purpose").
 */
const PAIRS_AT_MEDIUM =
  "Pairs of early units don't change this: they often finish at the big roll. A roll or two fits only when the pairs are units your final board keeps, or to keep a long win streak going.";

/** One or two sentences per rule, in the coach voice: what to do and why. */
const REASONS: Record<RuleId, string> = {
  "low-both":
    "Your health is low and you have plenty of gold, so level for the sure extra unit and then roll for upgrades, because holding gold now only costs more health.",
  "low-roll-pairs":
    "Your health is low and your bench holds several pairs, so roll now: finding those last copies is the quickest way to a stronger board.",
  "low-level-unit":
    "Your health is low and gold is short, so take the sure gain: level and put the strong unit from your bench on the board.",
  "low-roll-anyway":
    "Your health is low, so sitting still isn't an option. Roll now: with no pairs, a few rerolls can still find a strong unit or start a pair, and saved gold is no use once you're knocked out.",
  "low-reroll":
    "Your health is low and your board stays at its level on purpose, so roll down there now: its upgraded copies are what make it strong, and saved gold is no use once you're knocked out.",
  "reroll-slow": `Your board stays at its level on purpose to find copies of its cheap units, and your health can hold, so slow roll: each round, roll only the gold above ${TOP}, and your interest stays at its most. If your carry is still 1-star and your plan's window is ending (late stage 3 for a 2-cost carry), or a 3-cost board has just reached its level, roll down for the 2-star instead.`,
  "reroll-build": `Your board stays at its level on purpose, but you hold ${TOP} gold or less, so hold and let your interest build back up. Once you're over ${TOP}, roll the gold above it each round. If your carry is still 1-star and your plan's window is ending, or a 3-cost board has just reached its level, roll down for the 2-star now instead.`,
  "reroll-streak-roll": `Your board stays at its level on purpose and a long win streak is worth keeping, so roll a little for your pairs: a few rerolls at the level where your units are common can finish one and keep the streak. Then stop and build back over ${TOP}.`,
  "mid-level": `With medium health and a strong unit ready for the board, level once your next level is due, or a round early with gold above ${TOP}: that unit makes your board better at once. If the level isn't due and you hold ${TOP} gold or less, hold and let medium health pay for a loss. If this is the level your board does its big roll at, roll after it too.`,
  "mid-tempo": `Your board levels up, and the big roll (level 8, or 9 for a 5-cost carry) is still ahead, so the gold above ${TOP} goes toward your next level or stays saved for that roll. ${PAIRS_AT_MEDIUM}`,
  "mid-save": `Your board levels up, and with nothing ready to add and ${TOP} gold or less, hold: save toward your next level and the big roll (level 8, or 9 for a 5-cost carry). Medium health can pay for a loss while you build. If your next level is due now, buy it on pace, even below ${TOP}. ${PAIRS_AT_MEDIUM}`,
  "high-streak-roll":
    "Your health is high and a long win streak is worth keeping, so if your pairs are units you'll keep, roll a little for them: a roll or two that finish an upgrade can keep the streak alive. Stop there, and keep enough gold to stay on your leveling pace.",
  "high-streak-spare": `You're on a long win streak with nothing to finish, so put the gold above ${TOP} toward your next level, or keep it for the big roll (level 8, or 9 for a 5-cost carry): a bigger board helps keep the streak, and your interest stays at its most.`,
  "high-streak-hold": `You're on a long win streak, but with no pairs, nothing to add and no gold above ${TOP}, a roll or a level would buy little. Your high health can pay if the streak ends.`,
  "high-streak-level": `Your health is high and a long win streak is worth keeping, so level and add the strong unit from your bench once your next level is due on the winning timings, or a round early with gold above ${TOP}.`,
  "high-spare-xp": `Your health is high and you hold more than ${TOP} gold, so spend the extra on experience, a round early if need be, and put the strong unit from your bench on the board. Your interest stays at its most.`,
  "high-spare-tempo": `Your board levels up, and the big roll (level 8, or 9 for a 5-cost carry) is still ahead, so the gold above ${TOP} goes toward your next level or stays saved for that roll. Keeping your leveling pace keeps your board as big as the boards you meet, and pairs can wait for the big roll.`,
  "high-unit-level": `Your health is high and a strong unit is ready for the board, so level once your next level is due, even if it takes you below ${TOP}: the unit makes your board better at once. If that level isn't due yet, your health can wait while your gold builds.`,
  "high-hold": `Your health is high, so let it pay for a loss while your gold keeps earning interest toward your next level and the big roll (level 8, or 9 for a 5-cost carry). If your next level is due now, buy it on pace, even below ${TOP}.`,
};

/** The rule that decides a situation, in the order the lesson gives them. */
function ruleFor(s: Situation): RuleId {
  if (s.health === "low") {
    if (s.reroll) return "low-reroll";
    if (s.gold === "lot") return s.pairs && !s.unitReady ? "low-roll-pairs" : "low-both";
    if (s.pairs) return "low-roll-pairs";
    return s.unitReady ? "low-level-unit" : "low-roll-anyway";
  }
  if (s.reroll) {
    if (s.gold === "lot") return "reroll-slow";
    // A long win streak is asked about only at high health (QUESTION_ORDER).
    return s.health === "high" && s.winStreak && s.pairs ? "reroll-streak-roll" : "reroll-build";
  }
  if (s.health === "medium") {
    if (s.unitReady) return "mid-level";
    return s.gold === "lot" ? "mid-tempo" : "mid-save";
  }
  if (s.winStreak) {
    if (s.unitReady) return "high-streak-level";
    if (s.pairs) return "high-streak-roll";
    return s.gold === "lot" ? "high-streak-spare" : "high-streak-hold";
  }
  if (s.gold === "lot") return s.unitReady ? "high-spare-xp" : "high-spare-tempo";
  return s.unitReady ? "high-unit-level" : "high-hold";
}

const RULE_MOVE: Record<RuleId, Move> = {
  "low-both": "level-roll",
  "low-roll-pairs": "roll",
  "low-level-unit": "level",
  "low-roll-anyway": "roll",
  "low-reroll": "roll",
  "reroll-slow": "roll",
  "reroll-build": "hold",
  "reroll-streak-roll": "roll",
  "mid-level": "level",
  "mid-tempo": "level",
  "mid-save": "hold",
  "high-streak-roll": "roll",
  "high-streak-spare": "level",
  "high-streak-hold": "hold",
  "high-streak-level": "level",
  "high-spare-xp": "level",
  "high-spare-tempo": "level",
  "high-unit-level": "level",
  "high-hold": "hold",
};

export type Decision = { move: Move; reason: string };

export function decide(s: Situation): Decision {
  const rule = ruleFor(s);
  return { move: RULE_MOVE[rule], reason: REASONS[rule] };
}

/** Spare gold on a leveling board: experience and saving for the big roll are both good uses, so the quiz leaves these out. */
const SPARE_ON_A_LEVELING_BOARD: ReadonlySet<RuleId> = new Set(["mid-tempo", "high-spare-tempo", "high-streak-spare"]);

/**
 * True when the lesson gives one clear answer, so the quiz may ask it (the
 * picture still shows every moment with the table's suggestion). Left out:
 * (Two blind solves, 2026-11-15, found these need facts the table lacks.)
 * - low health on a leveling board: roll, level or both turns on the exact
 *   gold and level;
 * - a reroll board above low health slow rolling with no pairs, or holding
 *   under the top step with pairs;
 * - a win streak on a leveling board where the move is a roll or two, or a
 *   level under the top step: whether it keeps the streak turns on how close
 *   the fights are (the authored scenarios teach it with that fact);
 * - medium health, a strong unit ready and under the top step, where saving
 *   and leveling a little early are both defensible;
 * - high health off a streak, under the top interest step, with a strong
 *   unit ready, where saving and taking the unit now both depend on the round;
 * - gold above the top interest step on a leveling board with nothing ready
 *   to add, where buying experience and saving for the big roll are both good
 *   uses (owner, 2026-11-15); the authored level-or-roll scenarios, whose
 *   round and level decide between them, teach that call;
 * - pairs and a strong unit together where one pulls toward a roll and the
 *   other toward a level, unless the table says to do both;
 * - medium health with pairs, nothing ready and the top interest step not
 *   reached on a leveling board, where a roll or two for valuable pairs and
 *   holding are both defensible;
 * - medium health on a reroll board below the top interest step, where
 *   rolling for copies and building back up are both defensible.
 */
export function isClearCut(s: Situation): boolean {
  const rule = ruleFor(s);
  if (SPARE_ON_A_LEVELING_BOARD.has(rule)) return false;
  // High health, a strong unit ready and under the top step: saving and taking the unit now are both defensible without the round.
  if (rule === "high-unit-level") return false;
  // Medium health, under the top step, no level due yet: a unit ready pulls toward a level, savings toward holding.
  if (rule === "mid-level" && s.gold === "little") return false;
  // Low health on a leveling board: rolling, leveling, or both all turn on the exact gold and level.
  if (s.health === "low" && !s.reroll) return false;
  // A reroll board above low health: slow rolling with no pairs to finish, or rolling under the top step for pairs,
  // are judgment calls a quiz can't settle without more facts.
  if (s.reroll && s.health !== "low" && (s.gold === "lot" ? !s.pairs : s.pairs)) return false;
  // A win streak on a leveling board: whether a level ahead of pace or a roll or two keeps it turns on how close the fights are.
  if (rule === "high-streak-level" && s.gold === "little") return false;
  if (rule === "high-streak-roll") return false;
  if (s.health === "medium" && s.gold === "little" && (s.reroll || (s.pairs && !s.unitReady))) return false;
  if (!(s.pairs && s.unitReady)) return true;
  const move = decide(s).move;
  if (move === "level-roll") return true;
  const pairsAlone = decide({ ...s, unitReady: false }).move;
  const unitAlone = decide({ ...s, pairs: false }).move;
  return (pairsAlone === "roll") === (unitAlone === "roll");
}

/** Every made-up moment the controls can set, in a fixed order. */
export function allSituations(): Situation[] {
  const out: Situation[] = [];
  for (const health of HEALTH_BANDS_ORDER)
    for (const reroll of [false, true])
      for (const pairs of [true, false])
        for (const unitReady of [true, false])
          for (const gold of ["little", "lot"] as GoldAmount[])
            for (const winStreak of [true, false]) out.push({ health, reroll, pairs, unitReady, gold, winStreak });
  return out;
}

/** A short stable key ("high-lv-p-u-lot-s"; "rr" for a reroll board), for quiz question keys. */
export function situationKey(s: Situation): string {
  return [s.health, s.reroll ? "rr" : "lv", s.pairs ? "p" : "np", s.unitReady ? "u" : "nu", s.gold, s.winStreak ? "s" : "ns"].join("-");
}

/** The situation in plain words, for captions and quiz context. */
export function describeSituation(s: Situation): string {
  const bench = [s.pairs ? "several pairs on the bench" : "no pairs on the bench", s.unitReady ? "a strong unit ready for the board" : "no strong unit to add"];
  const gold = s.gold === "lot" ? "more gold than the top interest step needs" : "a little gold";
  const streak = s.winStreak ? ", and you're on a long win streak" : "";
  const board = s.reroll ? "a board that stays at its level on purpose" : "a board that levels up as usual";
  return `${HEALTH_WORDS[s.health]} health, ${board}, ${bench.join(", ")}, ${gold}${streak}.`;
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
  {
    apply: (s) => ({ ...s, reroll: !s.reroll }),
    text: (s) => (s.reroll ? "If your board leveled up as usual" : "If your board stayed at its level on purpose to roll"),
  },
];

/**
 * The first single change (health, pairs, unit, gold, streak, board type, in that order)
 * that gives a different move, or null when no one change would. With a long win streak
 * and pairs, the streak goes first: spending rule 4 (a roll or two on a long streak) has no
 * health condition, so a health change alone would contradict the medium-health reason.
 */
export function whatWouldChange(s: Situation): Change | null {
  const now = decide(s).move;
  const streakFirst = s.winStreak && s.pairs;
  const order = streakFirst ? [FLIPS[4], ...FLIPS.filter((_, i) => i !== 4)] : FLIPS;
  for (const flip of order) {
    const move = decide(flip.apply(s)).move;
    if (move !== now) return { text: flip.text(s), move };
  }
  return null;
}

/**
 * A yes/no question on the picture's path; "gold" asks for more gold than the
 * top interest step needs, "reroll" whether the board stays at its level on purpose.
 */
export type Question = "reroll" | "winStreak" | "unitReady" | "pairs" | "gold";
export type Answers = Record<Question, boolean>;

/**
 * The order each health band asks its questions in. Every band starts from
 * the board type, because a board that stays at its level on purpose rolls
 * where a leveling board would not. High health then asks about the win
 * streak; medium asks about a unit ready for the board, then gold (pairs
 * alone never decide it on a leveling board); low starts from gold, which
 * picks between rolling and leveling and rolling.
 */
export const QUESTION_ORDER: Record<HealthBand, readonly Question[]> = {
  high: ["reroll", "winStreak", "unitReady", "pairs", "gold"],
  medium: ["reroll", "unitReady", "gold", "pairs"],
  low: ["reroll", "gold", "pairs", "unitReady"],
};

const QUESTIONS: readonly Question[] = ["reroll", "pairs", "unitReady", "gold", "winStreak"];

export function situationOf(health: HealthBand, a: Answers): Situation {
  return { health, reroll: a.reroll, pairs: a.pairs, unitReady: a.unitReady, gold: a.gold ? "lot" : "little", winStreak: a.winStreak };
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
  const none: Answers = { reroll: false, winStreak: false, unitReady: false, pairs: false, gold: false };
  return { asked, situation: situationOf(health, { ...none, ...fixed }) };
}
