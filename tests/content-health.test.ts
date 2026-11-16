// Health stated with a round, on every surface that states one (audit L-12):
// lessons and their replays, situations, practice scenes, quiz banks, the
// advanced scenarios and the augment examples. A health is impossible when it
// is lower than the damage rules can take a player by that round, or higher
// than the stated losses leave (lib/game/player-damage healthRange):
// - lowest: every fight not stated as a win was lost, each with the whole
//   enemy team standing, and that team as big as the highest level
//   data/levelling.json reaches by the round plus `enemyUnitsAbovePace` in
//   data/rules.json (one level ahead of pace and one extra team slot). That is
//   a deliberately generous worst case, so only health no game can produce
//   fails;
// - highest: each stated loss cost at least the stage's base damage plus one
//   unit (a lost fight leaves at least one enemy unit standing).
// The structured facts (a `state`, `facts` or situation with a round and a
// health) are read as stated; prose is read where one string names exactly
// one round with a health number or a health band (config/quiz HEALTH_BANDS),
// and "lost three in a row" style results. Health worked out at runtime from
// the rules needs no check. The advanced quiz and augment examples are also
// checked by their own validators; level-or-roll.json by lib/quizzes/kit.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { HEALTH_BANDS } from "@/config/quiz";
import { practicePlan, type PracticePlan } from "@/content/lessons/practice";
import { fightRoundsBefore, healthProblem, healthRange, streakResults } from "@/lib/game/player-damage";
import { framePractice } from "@/lib/game/practice-frame";
import { getLessonArt } from "@/lib/lessons/art";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

/**
 * Known impossible health in files this check does not own (lessons, replays,
 * practice), waiting for the lesson writers: each key is
 * "file | where | round | health". Fix the content, then delete its line; a
 * line whose case now passes fails the test, so the list only shrinks.
 * Details and suggested values: the audit apply notes (health-failures.md).
 */
const KNOWN_PENDING_HEALTH: readonly string[] = [
];

const ROUND = /^[1-9]-[1-9]$/;
const BAND_RANGE = { high: [HEALTH_BANDS.high, rules.startingHealth], medium: [HEALTH_BANDS.low + 1, HEALTH_BANDS.high - 1], low: [1, HEALTH_BANDS.low] } as const;
type Band = keyof typeof BAND_RANGE;

/** Every JSON file under a folder. */
function jsonFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f));
}

/** Every string and object in a JSON value, with its path. */
function* walk(value: unknown, at = ""): Generator<{ at: string; value: unknown }> {
  yield { at, value };
  if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* walk(v, `${at}[${i}]`);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) yield* walk(v, at ? `${at}.${k}` : k);
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = (word: string) => NUMBER_WORDS[word.toLowerCase()] ?? (/^\d+$/.test(word) ? Number(word) : undefined);

/** A round named in prose ("It's 3-2", "at 4-1"), not "2-3 units" or "1-2 stars". */
const PROSE_ROUND = /\b([2-7]-[1-7])\b(?!\s*(?:cost|star|unit|copies|copy|gold))/g;
/** A health number: "on 30 health", "your health is 34"; not damage ("a loss costs 12 health"). */
const HEALTH_NUMBER = /(?<!(?:cost|costs|lose|loses|lost|losing|take|takes|took|deal|deals|minus|plus|more|less|extra|another|about|\+)\s+(?:only\s+|just\s+)?)\b(\d{1,3}) health\b|\bhealth (?:is|of|at|to|down to) (\d{1,3})\b(?!-\d)/gi;
const HEALTH_BAND = /\bhealth (?:is|has (?:slipped|dropped|fallen) to) (?:still )?(?:very )?(high|medium|low)\b|\b(high|medium|low) health\b|\b(low) on health\b/gi;
const LOST_RUN = /\blost (?:your |the )?(?:last )?(\w+) (?:player )?(?:fights? )?in a row\b|\blost your last (\w+) fights\b|\blost (\w+) fights\b/i;
const LOST_ALL = /\blost every (?:player )?fight so far\b/i;
const WON_RUN = /\bwon (?:your |the )?(?:last )?(\w+) (?:player )?(?:fights? )?in a row\b|\bwon your last (\w+) fights\b/i;

/** The results a sentence states, oldest first, as far as its words tell. */
function proseResults(text: string, round: string): string {
  if (LOST_ALL.test(text)) return "L".repeat(fightRoundsBefore(round).length);
  const lost = LOST_RUN.exec(text);
  const lostN = lost ? count(lost[1] ?? lost[2] ?? lost[3]) : undefined;
  if (lostN) return "L".repeat(lostN);
  const won = WON_RUN.exec(text);
  const wonN = won ? count(won[1] ?? won[2]) : undefined;
  return wonN ? "W".repeat(wonN) : "";
}

type Finding = { key: string; problem: string };

/** Problems in one content file: structured facts, loss pictures, and prose. */
function fileProblems(file: string): Finding[] {
  const out: Finding[] = [];
  const data = JSON.parse(readFileSync(file, "utf8")) as unknown;
  for (const { at, value } of walk(data)) {
    if (typeof value === "string") {
      const rounds = [...new Set([...value.matchAll(PROSE_ROUND)].map((m) => m[1]))];
      if (rounds.length !== 1) continue;
      const round = rounds[0];
      const known = proseResults(value, round);
      const range = healthRange(round, known);
      for (const m of value.matchAll(HEALTH_NUMBER)) {
        const health = Number(m[1] ?? m[2]);
        if (health < 1 || health > rules.startingHealth) continue;
        const problem = healthProblem(round, health, known);
        if (problem) out.push({ key: `${file} | ${at} | ${round} | ${health}`, problem: `"${value.slice(0, 80)}...": ${problem}` });
      }
      for (const m of value.matchAll(HEALTH_BAND)) {
        const band = (m[1] ?? m[2] ?? m[3]).toLowerCase() as Band;
        const [lo, hi] = BAND_RANGE[band];
        if (hi < range.min || lo > range.max)
          out.push({ key: `${file} | ${at} | ${round} | ${band}`, problem: `"${value.slice(0, 80)}...": ${band} health (${lo} to ${hi}) can't happen at ${round} (${range.min} to ${range.max})` });
      }
      continue;
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const o = value as Record<string, unknown>;
    const round = typeof o.stage === "string" ? o.stage : typeof o.round === "string" ? o.round : undefined;
    if (round && ROUND.test(round) && typeof o.health === "number") {
      const known = typeof o.results === "string" ? o.results : typeof o.streak === "number" ? streakResults(o.streak, fightRoundsBefore(round).length) : "";
      const problem = healthProblem(round, o.health, known);
      if (problem) out.push({ key: `${file} | ${at} | ${round} | ${o.health}`, problem });
    }
    // A loss picture: the health before a lost fight at a stage, reachable by that stage's last fight at the latest.
    if (o.kind === "health" && o.show === "loss" && typeof o.stage === "number" && typeof o.health === "number") {
      const lastFight = fightRoundsBefore(`${o.stage + 1}-1`).filter((f) => f.stage === o.stage).pop();
      if (!lastFight) continue;
      const lastRound = `${lastFight.stage}-${lastFight.round}`;
      if (o.health < healthRange(lastRound).min)
        out.push({ key: `${file} | ${at} | stage ${o.stage} | ${o.health}`, problem: `health ${o.health} before a stage ${o.stage} loss is lower than the damage rules allow by ${lastRound}` });
    }
  }
  return out;
}

/**
 * Practice scenes: the frame each plan and each moment's variant shows
 * (lib/game/practice-frame framePractice): your row, with this stage's fights
 * played so far as the frame shows them (won, or lost with `lost`), and the
 * other players' rows, whose results are not shown.
 */
function practiceProblems(): Finding[] {
  const lookup = getSetLookup(currentSetNumber())!;
  const screen = toDemoScreen(lookup)!;
  const ctx = { kit: toSandboxKit(lookup), screen, example: getLessonArt().boards.practice };
  const out: Finding[] = [];
  const check = (plan: PracticePlan, where: string) => {
    const framed = framePractice(screen, plan.setup?.level ?? 1, plan.frame);
    const round = framed.stage;
    const stage = Number(round.split("-")[0]);
    const known = (plan.frame?.lost ? "L" : "W").repeat(fightRoundsBefore(round).filter((f) => f.stage === stage).length);
    for (const p of framed.players) {
      const problem = healthProblem(round, p.health, p.you ? known : "");
      if (problem) out.push({ key: `practice | ${where} | ${round} | ${p.you ? "" : `${p.name} `}${p.health}`, problem });
    }
  };
  for (const lesson of TRACK_IDS.flatMap((track) => getLessons(track))) {
    const plan = practicePlan(lesson.id, ctx);
    if (!plan) continue;
    check(plan, lesson.id);
    for (const moment of plan.moments ?? []) moment.variants.forEach((v, i) => check(v, `${lesson.id} / ${moment.id}[${i}]`));
  }
  return out;
}

const files = [...jsonFiles("content/lessons"), ...jsonFiles("content/quizzes"), ...["advanced-quiz.json", "augment-examples.json"].map((f) => `data/sets/${currentSetNumber()}/${f}`)];
const findings = [...files.flatMap(fileProblems), ...practiceProblems()];

describe("stated health the damage rules can reach", () => {
  it("every surface states health a player can have at its round (known pending cases aside)", () => {
    const pending = new Set(KNOWN_PENDING_HEALTH);
    expect(findings.filter((f) => !pending.has(f.key)).map((f) => `${f.key}: ${f.problem}`)).toEqual([]);
  });

  it("the known-pending list holds only cases that still fail", () => {
    const failing = new Set(findings.map((f) => f.key));
    expect(KNOWN_PENDING_HEALTH.filter((key) => !failing.has(key))).toEqual([]);
  });

  it("the prose reader finds a round with a health number, a band and a loss run", () => {
    expect(proseResults("It's 4-1, you've lost your last three fights and your health is 34.", "4-1")).toBe("LLL");
    expect(proseResults("It's 3-2 and you've lost every player fight so far.", "3-2")).toBe("L".repeat(6));
    expect(proseResults("It's 3-2 and you've won five fights in a row.", "3-2")).toBe("WWWWW");
    expect([..."A stage 4 loss costs 12 health; you're on 30 health.".matchAll(HEALTH_NUMBER)].map((m) => m[1] ?? m[2])).toEqual(["30"]);
    expect([..."You're low on health at 3-5, level 6.".matchAll(HEALTH_NUMBER)]).toEqual([]);
    expect([..."It's 2-5 and your health is medium.".matchAll(HEALTH_BAND)].map((m) => m[1] ?? m[2] ?? m[3])).toEqual(["medium"]);
    expect([..."It's 2-3 units on 3-2".matchAll(PROSE_ROUND)].map((m) => m[1])).toEqual(["3-2"]);
  });
});
