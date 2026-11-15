import { fitReason, holderFit, needSentence, needWords, statFit } from "@/lib/game/item-fit";
import { sellBackFor, seededRng, shuffle, type Rng } from "@/lib/game/sandbox";
import {
  HEALTH_BANDS_ORDER,
  HEALTH_WORDS,
  MOVES,
  MOVE_WORDS,
  allSituations,
  decide,
  isClearCut,
  situationKey,
  walkPath,
  type HealthBand,
  type Move,
  type Situation,
} from "@/lib/lessons/spend-or-save";
import { JOB_PLACE } from "@/lib/lessons/role-chart";
import type { ItemView } from "@/lib/sets/catalog";
import { roleName, type RoleJob } from "@/lib/sets/roles";
import {
  KIND_SUBJECT,
  type GeneratedKind,
  type LevelOrRollScenario,
  type QuizAugmentMoment,
  type QuizBoard,
  type QuizBoardPiece,
  type QuizKit,
  type QuizOption,
  type QuizPicture,
  type QuizPiece,
  type QuizQuestion,
  type QuizScenarioData,
  type QuizUnit,
  type ScenarioKind,
} from "./types";

/**
 * Quiz question makers. Pure and seeded: the same kit and seed always give
 * the same questions. Units, traits and items come from the set's catalogue
 * by data (cost, range, role, traits, recipes, item stats), never by name;
 * numbers come from data/rules.json and the set's shop odds; where a job
 * stands from lib/lessons/role-chart JOB_PLACE; augment moments from
 * augment-examples.json with the lesson's fit rules; boards, carries and
 * their items from the saved recommended boards. "Level or roll" moments are
 * authored. Options that are always the same full set keep a natural order
 * (every unit cost or streak payout ascending, the fixed moves, the board's
 * rows front to back; marked `keepOrder`), so the order gives nothing away;
 * the rest are shuffled; the attempt shuffles the others again when it is made
 * (lib/quizzes/select.ts). Runs and attempts: lib/quizzes/bank.ts and
 * lib/quizzes/select.ts.
 */

export type Maker = (kit: QuizKit, rng: Rng) => QuizQuestion | null;

/** Units costing this much or less are used for the small boards. */
const CHEAP = 3;
const COLS = 7;

function pick<T>(rng: Rng, list: readonly T[]): T | undefined {
  return list.length === 0 ? undefined : list[Math.floor(rng() * list.length)];
}

/** "a", "a and b", "a, b and c". */
export function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Units in front (row 0) and behind (row 3), centred. */
function placeBoard(units: QuizUnit[]): QuizPiece[] {
  const row = (list: QuizUnit[], r: number) => {
    const start = Math.max(0, Math.floor((COLS - list.length) / 2));
    return list.map((unit, i) => ({ unit, row: r, col: start + i }));
  };
  return [...row(units.filter((u) => !u.ranged), 0), ...row(units.filter((u) => u.ranged), 3)];
}

const partKey = (a: string, b: string) => [a, b].sort().join("+");

// ---------------------------------------------------------------------------
// Items: what two components make

export const makePartsMake: Maker = (kit, rng) => {
  const parts = new Map(kit.components.map((c) => [c.id, c]));
  // A pair of parts must name exactly one item.
  const byPair = new Map<string, ItemView[]>();
  for (const item of kit.recipes) {
    const key = partKey(item.recipe![0].id, item.recipe![1].id);
    byPair.set(key, [...(byPair.get(key) ?? []), item]);
  }
  const names = new Map<string, number>();
  for (const item of kit.recipes) names.set(item.name, (names.get(item.name) ?? 0) + 1);
  const answers = kit.recipes.filter(
    (item) => byPair.get(partKey(item.recipe![0].id, item.recipe![1].id))!.length === 1 && names.get(item.name) === 1,
  );
  const answer = pick(rng, answers);
  if (!answer) return null;
  const [a, b] = answer.recipe!.map((p) => parts.get(p.id)!) as [ItemView, ItemView];

  // Distractors: items sharing one part first (they look plausible), then any.
  const shares = (item: ItemView) => item.recipe!.some((p) => p.id === a.id || p.id === b.id);
  const others = answers.filter((item) => item.id !== answer.id);
  const pool = [...shuffle(rng, others.filter(shares)), ...shuffle(rng, others.filter((i) => !shares(i)))];
  const distractors: ItemView[] = [];
  for (const item of pool) {
    if (distractors.length === 3) break;
    if (!distractors.some((d) => d.name === item.name)) distractors.push(item);
  }
  if (distractors.length < 3) return null;
  const options: QuizOption[] = shuffle(rng, [answer, ...distractors]).map((item) => ({ id: item.id, text: item.name, item }));
  const same = a.id === b.id;
  return {
    key: `parts-make:${answer.id}`,
    kind: "parts-make",
    subject: KIND_SUBJECT["parts-make"],
    prompt: same ? `Your two components are both ${a.name}. What can you make?` : `Your two components are ${a.name} and ${b.name}. What can you make?`,
    picture: { type: "parts", parts: [a, b] },
    options,
    correctOptionId: answer.id,
    explanation: `${a.name} + ${b.name} make ${answer.name}. In a game, point at a component to see what it makes.`,
    optionNotes: Object.fromEntries(distractors.map((item) => [item.id, `${item.name} is made from ${item.madeFromText}.`])),
    takeaway: "Before you combine two components, check what they make, so the item suits a unit on your board.",
  };
};

// ---------------------------------------------------------------------------
// Boards (Intermediate): who should hold an item

/** Items whose stats are clearly defensive or clearly offensive (the fetch script saves them). */
export function holdableItems(kit: QuizKit): ItemView[] {
  return kit.recipes.filter((item) => isPlainItem(item) && item.statKind && item.statWords && item.statWords.length > 0);
}

/** A finished item made for stats, not an emblem (which mainly gives a trait) or another special kind. */
const isPlainItem = (item: ItemView) => !item.category || item.category === "finished";

const BACK_JOBS = new Set(["marksman", "caster"]);

const whoHoldsCache = new WeakMap<QuizKit, { item: ItemView; melee: QuizUnit[]; ranged: QuizUnit[] }[]>();

/**
 * Each holdable item with the units who-holds-it may show for it, once per
 * kit. One clear answer, a plain fit or misfit (Intermediate lesson "Who gets
 * the item?": defensive items on the tank, damage items on the carry): the unit it goes on uses its stats by the plain rule
 * (lib/game/item-fit statFit), and the other gets nothing from them and does
 * not have the item on its usual list (holderFit poor). Never a good holder
 * shown as the wrong one. Items with no such pair (a defensive item with mana
 * helps every back-row unit too) are left out.
 */
function whoHoldsPairs(kit: QuizKit) {
  const cached = whoHoldsCache.get(kit);
  if (cached) return cached;
  const tanks = kit.units.filter((u) => !u.ranged && u.cost <= CHEAP && u.role?.job === "tank");
  const backs = kit.units.filter((u) => u.ranged && u.cost <= CHEAP && !!u.role && BACK_JOBS.has(u.role.job));
  const pairs = holdableItems(kit)
    .map((item) => {
      const defensive = item.statKind === "defensive";
      return {
        item,
        melee: tanks.filter((u) => (defensive ? statFit(item, u) === "good" : holderFit(item, u) === "poor")),
        ranged: backs.filter((u) => (defensive ? holderFit(item, u) === "poor" : statFit(item, u) === "good")),
      };
    })
    .filter((p) => p.melee.length > 0 && p.ranged.length > 0);
  whoHoldsCache.set(kit, pairs);
  return pairs;
}

export const makeWhoHoldsIt: Maker = (kit, rng) => {
  const parts = new Map(kit.components.map((c) => [c.id, c]));
  const pairs = whoHoldsPairs(kit);
  const choice = pick(rng, pairs);
  if (!choice) return null;
  const { item } = choice;
  const defensive = item.statKind === "defensive";
  const melee = pick(rng, choice.melee)!;
  const ranged = pick(rng, choice.ranged)!;
  const [a, b] = item.recipe!.map((p) => parts.get(p.id)!) as [ItemView, ItemView];
  const front: QuizOption = { id: "front", text: `${melee.name}, in the front row`, detail: "Melee: fights up close", unit: melee };
  const back: QuizOption = { id: "back", text: `${ranged.name}, in the back row`, detail: "Ranged: attacks from a distance", unit: ranged };
  const bench: QuizOption = { id: "bench", text: "Keep it on the bench for now" };
  const words = listWords(item.statWords!);
  const one = item.statWords!.length === 1;
  // Lead with what each unit needs for its job (lib/game/item-fit), then what the item gives towards it.
  const [holder, other] = defensive ? [melee, ranged] : [ranged, melee];
  const need = needSentence(holder, roleName(holder.role!));
  const reason = fitReason(item, holder);
  const why =
    need && reason
      ? `${need} ${reason}`
      : defensive
        ? `${item.name} gives ${words}, which ${one ? "keeps" : "keep"} a unit standing. It helps most on ${melee.name}, the front unit that takes the hits.`
        : `${item.name} gives ${words}, which ${one ? "adds" : "add"} damage. It helps most on ${ranged.name}, your damage dealer in the back row.`;
  return {
    key: `who-holds-it:${item.id}`,
    kind: "who-holds-it",
    subject: KIND_SUBJECT["who-holds-it"],
    prompt: `You made ${item.name}, which gives ${words}. Who should hold it?`,
    picture: { type: "holder", parts: [a, b], item, board: placeBoard([melee, ranged]) },
    options: shuffle(rng, [front, back, bench]),
    correctOptionId: defensive ? "front" : "back",
    explanation: `${why} An item on the bench helps nobody.`,
    optionNotes: (defensive
      ? {
          back: `${ranged.name} stays behind the front row and takes fewer hits. It needs ${needWords(other)}, and ${item.name} gives none of that.`,
          bench: "An item on the bench helps in no fights.",
        }
      : { front: `${melee.name} holds the front line and needs ${needWords(other)}. ${item.name} gives none of them.`, bench: "An item on the bench helps in no fights." }) as Record<string, string>,
    takeaway: "Ask what each unit needs for its job: toughness for the tank in front; damage, attack speed or mana for the damage dealer behind.",
  };
};

// ---------------------------------------------------------------------------
// Traits: which unit switches the trait on

export const makeCompletesTrait: Maker = (kit, rng) => {
  const has = (u: QuizUnit, id: string) => u.traits.some((t) => t.id === id) || (u.forms ?? []).some((f) => f.traits.some((t) => t.id === id));
  // Units with other forms can carry different traits per form; leave them out so the answer is clear.
  const plain = kit.units.filter((u) => !u.forms || u.forms.length === 0);
  const eligible = kit.traits.filter((t) => {
    const first = t.breakpoints[0] ?? 0;
    return first >= 2 && first - 1 <= COLS && plain.filter((u) => has(u, t.id)).length >= first;
  });
  const trait = pick(rng, eligible);
  if (!trait) return null;
  const first = trait.breakpoints[0];
  const members = shuffle(rng, plain.filter((u) => has(u, trait.id)));
  const board = members.slice(0, first - 1);
  const answer = members[first - 1];
  const fillers = shuffle(rng, plain.filter((u) => !has(u, trait.id))).slice(0, 4);
  if (!answer || fillers.length < 4) return null;
  const shop = shuffle(rng, [answer, ...fillers]);
  const options: QuizOption[] = shop.map((u) => ({
    id: u.id,
    text: u.name,
    detail: u.traits.map((t) => t.name).join(", "),
    unit: u,
  }));
  const have = first - 1;
  return {
    key: `completes-trait:${trait.id}`,
    kind: "completes-trait",
    subject: KIND_SUBJECT["completes-trait"],
    prompt: `You have ${have} ${trait.name} ${have === 1 ? "unit" : "units"} on your board, and ${trait.name} switches on at ${first}. Which unit in the shop switches it on?`,
    picture: { type: "trait", trait: { id: trait.id, name: trait.name, iconUrl: trait.iconUrl, breakpoint: first }, board: placeBoard(board) },
    options,
    correctOptionId: answer.id,
    explanation: `${answer.name} has ${trait.name}. Put it on the board and you have ${first} units with ${trait.name}, which switches the trait on.`,
    optionNotes: Object.fromEntries(fillers.map((u) => [u.id, `${u.name} has ${listWords(u.traits.map((t) => t.name))}, not ${trait.name}.`])),
    takeaway: "Before you buy for a trait, count how many units you have and how many it needs.",
  };
};

// ---------------------------------------------------------------------------
// Levelling: buy experience, refresh the shop, or save (authored moments)

export const LEVEL_OR_ROLL_OPTIONS: QuizOption[] = [
  { id: "level", text: "Buy experience" },
  { id: "roll", text: "Reroll" },
  { id: "save", text: "Hold" },
];

/** One line per answer, from the quick-start lesson "Level up or reroll". */
const LEVEL_OR_ROLL_TAKEAWAY: Record<LevelOrRollScenario["answer"], string> = {
  level: "Behind the lobby, or is your next level due? Buy experience: a board as big as the ones you meet protects your health.",
  roll: "Roll when it has a purpose: low health, a board that stays at its level, a streak worth keeping, or pairs of units your final board keeps.",
  save: "Healthy, on pace and nothing worth finishing? Hold, and build toward your next level and the big roll at level 8.",
};

export const makeLevelOrRoll: Maker = (kit, rng) => {
  const s = pick(rng, kit.scenarios);
  return s ? levelOrRollQuestion(s) : null;
};

/** One question per authored "level or roll" moment. */
export function allLevelOrRoll(kit: QuizKit): QuizQuestion[] {
  return kit.scenarios.map(levelOrRollQuestion);
}

/**
 * An authored moment as a question: its situation in words (no stat tiles; the
 * numbers stay in the file for the guide checks), its question, the three
 * moves in their fixed order and a note on each move that loses.
 */
function levelOrRollQuestion(s: LevelOrRollScenario): QuizQuestion {
  return {
    key: `level-or-roll:${s.id}`,
    kind: "level-or-roll",
    subject: KIND_SUBJECT["level-or-roll"],
    prompt: `${s.context} ${s.question}`,
    options: LEVEL_OR_ROLL_OPTIONS.map((o) => ({ ...o })),
    keepOrder: true,
    correctOptionId: s.answer,
    explanation: s.explanation,
    optionNotes: { ...s.notes },
    takeaway: LEVEL_OR_ROLL_TAKEAWAY[s.answer],
  };
}

// ---------------------------------------------------------------------------
// Gold: buy experience without losing interest

/** The interest numbers from data/rules.json (the lesson's interest picture passes the file itself). */
type InterestRules = Pick<QuizKit["rules"], "interestPerGold" | "interestPerStep" | "maxInterest" | "maxInterestGold">;

export function interestFor(gold: number, rules: InterestRules): number {
  return Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);
}

/** Gold you can spend and still earn the same interest. */
export function spendableKeepingInterest(gold: number, rules: InterestRules): number {
  const keep = Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerGold, rules.maxInterestGold);
  return gold - keep;
}

/** Answers for "how many buys of experience", from none to two. */
const XP_BUYS_WORDS = ["Not at all yet", "Once", "Twice"] as const;

/**
 * Gold, in a game moment: you want to level up, so how many times can you buy
 * experience this round without lowering your interest? Amounts run from just
 * over the first interest step to just under the top step plus one more step,
 * so the gold above the top step goes to leveling, never "spare" to throw away
 * (owner, 2026-11-15). Kept the key `keep-interest:<gold>`.
 */
export const makeKeepInterest: Maker = (kit, rng) => {
  const r = kit.rules;
  const amounts: number[] = [];
  for (let g = 2 * r.interestPerGold; g < r.maxInterestGold + r.interestPerGold; g++) {
    const buys = Math.floor(spendableKeepingInterest(g, r) / r.xpCost);
    if (buys < XP_BUYS_WORDS.length && g >= r.xpCost) amounts.push(g);
  }
  const gold = pick(rng, amounts);
  if (gold === undefined) return null;
  const spare = spendableKeepingInterest(gold, r);
  const keep = gold - spare;
  const buys = Math.floor(spare / r.xpCost);
  const interest = interestFor(gold, r);
  const options = XP_BUYS_WORDS.map((text, n) => ({ id: `b${n}`, text }));
  const after = (n: number) => gold - n * r.xpCost;
  const capped = gold >= r.maxInterestGold;
  const step = capped ? `Interest stops at +${r.maxInterest} once you hold ${r.maxInterestGold} gold` : `${gold} gold pays +${interest}, one for each full ${r.interestPerGold}`;
  const fits =
    buys === 0
      ? `Even one buy takes you to ${after(1)} gold, which pays +${interestFor(after(1), r)}. Wait for next round's income, then buy.`
      : `Keep ${keep}, and the ${spare} above it pays for ${buys === 1 ? "one buy" : "two buys"} at ${r.xpCost} gold each. ${buys === 1 ? "A second buy" : "A third buy"} would take you to ${after(buys + 1)} and +${interestFor(after(buys + 1), r)}.`;
  return {
    key: `keep-interest:${gold}`,
    kind: "keep-interest",
    subject: KIND_SUBJECT["keep-interest"],
    prompt: `You hold ${gold} gold and want to level up soon. How many times can you buy experience this round and still earn +${interest} interest?`,
    context: `Each full ${r.interestPerGold} gold you hold earns +${r.interestPerStep} interest, up to +${r.maxInterest} at ${r.maxInterestGold} gold, and each buy of experience costs ${r.xpCost} gold.`,
    options,
    keepOrder: true,
    correctOptionId: `b${buys}`,
    optionNotes: Object.fromEntries(
      options
        .map((_, n) => n)
        .filter((n) => n !== buys)
        .map((n) => [
          `b${n}`,
          n < buys
            ? `${n === 0 ? "Waiting" : "One buy"} keeps your interest too, but you could buy ${buys === 1 ? "once" : "twice"} and reach your next level sooner at no cost to interest.`
            : `${n === 1 ? "One buy" : "Two buys"} leave${n === 1 ? "s" : ""} you ${after(n)} gold, which pays +${interestFor(after(n), r)} instead of +${interest}.`,
        ]),
    ),
    takeaway: `Before you buy experience, find the interest step just below your gold: what's above it can level you up without costing any interest.`,
    explanation: `${step}. ${fits}`,
  };
};

// ---------------------------------------------------------------------------
// Decisions: spend or save, decided by health (the "Spend or save?" lesson's table)

export const SPEND_OR_SAVE_OPTIONS: QuizOption[] = MOVES.map((move) => ({ id: move, text: MOVE_WORDS[move] }));

type Fact = Exclude<keyof Situation, "health">;
const FACTS: readonly Fact[] = ["reroll", "winStreak", "unitReady", "pairs", "gold"];

/** True when the facts given (health and `known`) settle the move, whatever the other facts are. */
function settles(s: Situation, known: readonly Fact[], move: Move): boolean {
  let all: Situation[] = [s];
  for (const f of FACTS) {
    if (known.includes(f)) continue;
    all = all.flatMap((x) => (f === "gold" ? [{ ...x, gold: "little" as const }, { ...x, gold: "lot" as const }] : [{ ...x, [f]: true }, { ...x, [f]: false }]));
  }
  return all.every((x) => decide(x).move === move);
}

/**
 * Each moment the quiz can ask: the lesson's path for it (lib/lessons/spend-or-save
 * walkPath), so only the facts that can change the move are stated and every
 * fact left out cannot change it. Both bench facts are always stated as they
 * are, even when the path never asks one: pairs that don't change the move
 * are the trap a leveling board's moment tests (owner, 2026-11-15). A reroll
 * board's moment never has a strong unit ready, since that board doesn't
 * level. Moments that read the same are asked once; only clear-cut ones
 * (isClearCut).
 */
const spendOrSaveMoments = (() => {
  let cached: { situation: Situation; asked: Fact[] }[] | null = null;
  return () => {
    if (cached) return cached;
    const seen = new Map<string, { situation: Situation; asked: Fact[] }>();
    for (const s of allSituations()) {
      if (s.reroll && s.unitReady) continue;
      const path = walkPath(s.health, { reroll: s.reroll, winStreak: s.winStreak, unitReady: s.unitReady, pairs: s.pairs, gold: s.gold === "lot" });
      const situation: Situation = { ...path.situation, pairs: s.pairs, unitReady: s.unitReady };
      const key = situationKey(situation);
      if (!seen.has(key) && isClearCut(situation)) seen.set(key, { situation, asked: path.asked });
    }
    cached = [...seen.values()];
    return cached;
  };
})();

const HEALTH_LINE: Record<HealthBand, string> = {
  high: "Your health is high",
  medium: "Your health is medium",
  low: "You're low on health",
};

/** The question per health band: the tradeoff that band weighs. */
/** One question for every band, so its wording never hints at the move (a blind solve read "where should your gold go" as "don't hold"). */
const SPEND_OR_SAVE_QUESTION = "What do you do with your gold this round?";

/** The board type and timing, the stem's first sentence; the economy test reads these phrases back. */
const BOARD_WORDS = {
  leveling: "You're on pace on a board that levels up toward its big roll at level 8, with no level due yet and no augment round next.",
  reroll: "You're at the low level your board stays at on purpose to roll for its cheap units, with no augment round next.",
} as const;

/**
 * The moment in two sentences: the board type and timing (every band's path
 * asks the board type first), then health, gold (always said, so no reader
 * guesses it), the streak when it matters, and the bench.
 */
function spendOrSaveSituation(s: Situation, asked: readonly Fact[], maxGold: number): string {
  const clauses: string[] = [`${HEALTH_LINE[s.health]}`, `you hold ${s.gold === "lot" ? "more than" : "under"} ${maxGold} gold`];
  if (asked.includes("winStreak")) clauses.push(s.winStreak ? "you're on a long win streak" : "you're not on a win streak");
  // Both bench facts are always said (for one the path never asks, its own "no", which cannot change the move), so no reader wonders about the other.
  clauses.push(
    s.pairs && s.unitReady
      ? "your bench holds several pairs and a strong unit waiting for a new board slot"
      : s.pairs
        ? "your bench holds several pairs but no strong unit waiting for a slot"
        : s.unitReady
          ? "your bench holds a strong unit waiting for a new board slot but no pairs"
          : "your bench holds no pairs and no strong unit waiting for a slot",
  );
  return `${s.reroll ? BOARD_WORDS.reroll : BOARD_WORDS.leveling} ${listWords(clauses)}.`;
}

/**
 * Why a move that loses here loses. First the one change to a stated fact
 * that would make it the call (only a change whose move holds whatever the
 * unstated facts are), then a line tied to the stated facts, then a change of
 * health, then a plain line on that move.
 */
function spendOrSaveNote(s: Situation, asked: readonly Fact[], move: Move, maxGold: number): string {
  const name = MOVE_WORDS[move];
  const answer = decide(s).move;
  // A reroll board never levels: say why directly rather than "if your board leveled up as usual".
  if (s.reroll && (move === "level" || move === "level-roll"))
    return "Your board stays at this level on purpose: a level lowers the odds of the cheap copies it needs and spends gold its rolls need.";
  const factChange = asked
    .map((f) => {
      const to: Situation = f === "gold" ? { ...s, gold: s.gold === "lot" ? "little" : "lot" } : { ...s, [f]: !s[f] };
      const words =
        f === "reroll"
          ? s.reroll ? "if your board leveled up as usual" : "if your board stayed at a low level on purpose to roll"
          : f === "winStreak"
            ? s.winStreak ? "if you weren't on a win streak" : "if you were on a long win streak"
            : f === "unitReady"
              ? s.unitReady ? "if no strong unit were ready for the board" : "if a strong unit were ready for the board"
              : f === "pairs"
                ? s.pairs ? "if you had no pairs" : "if you held several pairs"
                : s.gold === "lot" ? `if you held ${maxGold} gold or less` : `if you held more than ${maxGold} gold`;
      return { to, words };
    })
    .find((c) => settles(c.to, asked, move));
  if (factChange) return `${name} would be the call ${factChange.words}.`;
  // Both bench facts are always stated (spendOrSaveSituation).
  const noUnit = !s.unitReady;
  const noPairs = !s.pairs;
  const health = HEALTH_WORDS[s.health].toLowerCase();
  if (move === "hold") {
    if (s.health === "low") return "At low health, holding only costs more health, and saved gold is no use once you're knocked out.";
    if (s.reroll) return `Your board gets stronger by rolling at its level, and the gold above ${maxGold} can roll each round without lowering your interest.`;
    if (s.winStreak) return "Holding puts your win streak at risk, and your streak is worth keeping.";
    if (s.unitReady) return "Holding passes up a sure gain: the strong unit on your bench makes your board better as soon as it has a spot.";
    return `Gold above ${maxGold} earns no more interest. Spent on experience, it brings your next level sooner and keeps your board on pace, and your interest stays at its most.`;
  }
  if (move === "level") {
    if (answer === "level-roll") return "A level alone stops short: this moment calls for rolling for upgrades too.";
    if (answer === "hold")
      return `With nothing ready to add, a level now drops you under ${maxGold} gold and cuts your interest. Your ${health} health can pay for a loss while you save toward the next level.`;
    if (noUnit && answer === "roll")
      return s.winStreak
        ? "A level adds a slot with nothing ready to fill it, while a roll or two can finish the upgrades that keep your streak alive."
        : "A level adds a slot with nothing ready to fill it, while rolls can finish your pairs before the next loss.";
    if (answer === "roll") return "A level spends your gold on a slot instead of the copies your pairs need.";
  }
  if (move === "roll") {
    if (answer === "level-roll")
      return asked.includes("unitReady") && s.unitReady ? "Rolling alone leaves your strong unit sitting on the bench." : "Rolling alone skips the sure extra unit a level gives you first.";
    if (s.reroll && answer === "hold") return `Rolling now takes you further under ${maxGold} gold. Build your interest back up first, then roll the gold above it each round.`;
    if (noPairs) return "With no pairs to finish, rolling spends gold hoping for luck.";
    if (answer === "level" && s.unitReady) return "Rolling looks for upgrades, but the sure gain here is the strong unit on your bench.";
    if (answer === "level")
      return "Your board levels up, so rolling at this level for your pairs delays your next level and spends gold your big roll at level 8 needs. Pairs often finish then.";
    if (answer === "hold") return `Rolling at this level for your pairs spends gold your leveling pace needs, and your ${health} health can pay for a loss.`;
  }
  const healthChange = HEALTH_BANDS_ORDER.filter((h) => h !== s.health).find((h) => settles({ ...s, health: h }, asked, move));
  if (healthChange) return `${name} would be the call if your health were ${HEALTH_WORDS[healthChange].toLowerCase()}.`;
  const plain: Record<Move, string> = {
    hold: "Holding keeps your interest, but this moment calls for spending some gold.",
    level: "A level alone adds a slot but finds none of the upgrades this moment needs.",
    roll: "Rolling spends gold on copies, which this moment doesn't call for.",
    "level-roll": "Leveling and rolling spends the most gold of all, more than this moment needs.",
  };
  return plain[move];
}

export const makeSpendOrSave: Maker = (kit, rng) => {
  // Only moments with one defensible answer (see isClearCut), each stated as the lesson's path states it.
  const m = pick(rng, spendOrSaveMoments());
  if (!m) return null;
  const { situation: s, asked } = m;
  const { move, reason } = decide(s);
  const maxGold = kit.rules.maxInterestGold;
  return {
    key: `spend-or-save:${situationKey(s)}`,
    kind: "spend-or-save",
    subject: KIND_SUBJECT["spend-or-save"],
    // The table reads one round alone; the lesson adds that an augment round next can be worth waiting for, so the moment rules it out.
    prompt: `${spendOrSaveSituation(s, asked, maxGold)} ${SPEND_OR_SAVE_QUESTION}`,
    // Hold, level up, roll, level and roll: from spending least to most.
    options: SPEND_OR_SAVE_OPTIONS.map((o) => ({ ...o })),
    keepOrder: true,
    correctOptionId: move,
    explanation: `${MOVE_WORDS[move]}. ${reason}`,
    optionNotes: Object.fromEntries(MOVES.filter((o) => o !== move).map((o) => [o, spendOrSaveNote(s, asked, o, maxGold)])),
    takeaway:
      "Before you spend, name your health as high, medium or low, say whether your board levels up or stays at its level to roll, and check your bench for a strong unit ready for the board.",
  };
};

// ---------------------------------------------------------------------------
// Shared helpers for the newer kinds

/** "a Magic Caster", "an Attack Marksman". */
function withArticle(words: string): string {
  return `${/^[AEIOU]/i.test(words) ? "an" : "a"} ${words}`;
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * `answer` plus `count` different wrong numbers from `candidates` (at least
 * `min`), shuffled; null when too few. Not kept in ascending order: the wrong
 * numbers sit mostly around the answer, so sorted it would usually be the
 * middle one.
 */
function numberOptions(rng: Rng, answer: number, candidates: number[], count: number, unit: string, min = 0, first: number[] = []): QuizOption[] | null {
  const ok = (n: number) => Number.isInteger(n) && n >= min && n !== answer;
  const pool = [...first.filter(ok), ...shuffle(rng, candidates.filter(ok))];
  const wrong = [...new Set(pool)].slice(0, count);
  if (wrong.length < count) return null;
  return shuffle(rng, [answer, ...wrong]).map((n) => ({ id: `n${n}`, text: `${n} ${unit}` }));
}

/**
 * The places a "where does it stand" answer can name, the same three every
 * time so the options never hint at the answer: the rows of your half (row 0
 * is the front).
 */
const rowSpaces = (r: number): [number, number][] => Array.from({ length: COLS }, (_, c) => [r, c]);
export const PLACE_OPTIONS = {
  front: { text: "In the front row", spaces: rowSpaces(0) },
  middle: { text: "In the middle rows", spaces: [...rowSpaces(1), ...rowSpaces(2)] },
  back: { text: "In the back row", spaces: rowSpaces(3) },
} as const;
export type PlaceOption = keyof typeof PLACE_OPTIONS;
const PLACES: PlaceOption[] = ["front", "middle", "back"];

/** Who each place suits, said after a pick of that place (with assassins once the roles lesson has taught them). */
function placeNotes(assassins: boolean): Record<PlaceOption, string> {
  return {
    front: "The front row is for tanks, which take the first hits.",
    middle: "The middle rows sit between: a tank there is reached late, and a damage dealer sooner.",
    back: assassins
      ? "The back row is for marksmen and casters, who hit from a distance, and assassins, who wait in its corners."
      : "The back row is for marksmen and casters, who hit from a distance.",
  };
}

/** True when every space where the job normally stands lies in `spaces` (lib/lessons/role-chart JOB_PLACE). */
function placeHolds(job: RoleJob, spaces: readonly (readonly [number, number])[]): boolean {
  const want = JOB_PLACE[job].spaces;
  return want.length > 0 && want.every(([r, c]) => spaces.some(([sr, sc]) => sr === r && sc === c));
}

/** True when every space is one where the job normally stands (lib/lessons/role-chart JOB_PLACE). */
function standsIn(job: RoleJob, spaces: readonly (readonly [number, number])[]): boolean {
  const ok = JOB_PLACE[job].spaces;
  return ok.length > 0 && spaces.every(([r, c]) => ok.some(([or, oc]) => or === r && oc === c));
}

/**
 * Jobs with one clear place, per kind. `where-stands` (Fundamentals positioning lesson): tanks in front,
 * marksmen and casters behind. `role-stands` (Intermediate "Know your unit roles") adds assassins, who wait
 * in a back corner.
 */
const PLACED_JOBS: Record<"where-stands" | "role-stands", ReadonlySet<RoleJob>> = {
  "where-stands": new Set(["tank", "marksman", "caster"]),
  "role-stands": new Set(["tank", "marksman", "caster", "assassin"]),
};

/** A unit whose job is one of `jobs`, and whose range agrees with it. */
function clearlyPlaced(u: QuizUnit, jobs: ReadonlySet<RoleJob>): boolean {
  const job = u.role?.job;
  if (!job || !jobs.has(job)) return false;
  if (job === "tank") return !u.ranged;
  if (job === "marksman" || job === "caster") return u.ranged;
  return true;
}

// ---------------------------------------------------------------------------
// Positioning: where a unit of a given job stands. The Fundamentals kind leaves assassins out; the
// Intermediate one (unit roles) asks them too, half the time when the set has any, since they are what it adds.

const whereStands =
  (kind: "where-stands" | "role-stands"): Maker =>
  (kit, rng) => {
    const placed = kit.units.filter((u) => clearlyPlaced(u, PLACED_JOBS[kind]));
    const assassins = placed.filter((u) => u.role?.job === "assassin");
    const unit = pick(rng, assassins.length > 0 && rng() < 0.5 ? assassins : placed);
    if (!unit || !unit.role) return null;
    const job = unit.role.job;
    // The one row that holds every space the job stands in.
    const right = PLACES.filter((id) => placeHolds(job, PLACE_OPTIONS[id].spaces));
    if (right.length !== 1) return null;
    const role = roleName(unit.role);
    return {
      key: `${kind}:${unit.id}`,
      kind,
      subject: KIND_SUBJECT[kind],
      prompt: `Your ${unit.name} is ${withArticle(role)}. Where should it stand?`,
      context: "Your half of the board has four rows, and the enemy is beyond the front row.",
      picture: { type: "rows", unit, role },
      // Front to back, as the rows stand.
      options: PLACES.map((id) => ({ id, text: PLACE_OPTIONS[id].text })),
      keepOrder: true,
      correctOptionId: right[0],
      explanation: `${unit.name} is ${withArticle(role)}, so it stands ${JOB_PLACE[job].words}.${job === "assassin" ? " The corners are the ends of the back row." : ""}`,
      optionNotes: Object.fromEntries(PLACES.filter((id) => id !== right[0]).map((id) => [id, placeNotes(kind === "role-stands")[id]])),
      takeaway:
        kind === "role-stands"
          ? "Place each unit by its job: tanks in front, marksmen and casters behind, assassins in a back corner."
          : "Place each unit by its job: tanks in front, marksmen and casters behind.",
    };
  };

export const makeWhereStands = whereStands("where-stands");
export const makeRoleStands = whereStands("role-stands");

// ---------------------------------------------------------------------------
// Positioning: which unit is out of place (a back-line unit standing in front)

export const makeWhoMoves: Maker = (kit, rng) => {
  const tanks = shuffle(rng, kit.units.filter((u) => u.role?.job === "tank" && !u.ranged));
  const backs = shuffle(rng, kit.units.filter((u) => (u.role?.job === "marksman" || u.role?.job === "caster") && u.ranged));
  if (tanks.length < 2 || backs.length < 2) return null;
  const [t1, t2] = tanks;
  const [stray, behind] = backs;
  const front = shuffle(rng, [1, 2, 3, 4, 5]);
  const board: QuizPiece[] = [
    { unit: t1, row: 0, col: front[0] },
    { unit: t2, row: 0, col: front[1] },
    { unit: stray, row: 0, col: front[2] },
    { unit: behind, row: 3, col: Math.floor(rng() * COLS) },
  ];
  // Exactly one unit stands outside its job's place.
  const out = board.filter((p) => !standsIn(p.unit.role!.job, [[p.row, p.col]]));
  if (out.length !== 1 || out[0].unit.id !== stray.id) return null;
  if (new Set(board.map((p) => p.unit.name)).size !== board.length) return null;
  const role = roleName(stray.role!);
  return {
    key: `who-moves:${stray.id}`,
    kind: "who-moves",
    subject: KIND_SUBJECT["who-moves"],
    prompt: "Which unit is out of position?",
    context: "Tanks go in front and damage dealers behind.",
    picture: {
      type: "board",
      board,
      caption: "Picture: your board, enemy side at the top",
      label: `Your board: ${board.map((p) => `${p.unit.name} in the ${p.row === 0 ? "front" : "back"} row`).join(", ")}.`,
    },
    options: shuffle(rng, board).map((p) => ({ id: p.unit.id, text: p.unit.name, detail: roleName(p.unit.role!), unit: p.unit })),
    correctOptionId: stray.id,
    explanation: `${stray.name} is ${withArticle(role)}: it belongs ${JOB_PLACE[stray.role!.job].words}. In the front row it takes the first hits instead of the tanks.`,
    optionNotes: Object.fromEntries(
      board
        .filter((p) => p.unit.id !== stray.id)
        .map((p) => [p.unit.id, `${p.unit.name} is ${withArticle(roleName(p.unit.role!))}, already ${p.row === 0 ? "in the front row" : "in the back row"} where it belongs.`]),
    ),
    takeaway: "Before each fight, check that every unit stands where its job wants it.",
  };
};

// ---------------------------------------------------------------------------
// Shop and upgrades: which cost shows up most at a level (the set's shop odds)

/** Levels whose odds have one clear most common cost (levels where only one cost can show are left out). */
export function oddsLevels(odds: number[][] | null): { level: number; cost: number; row: number[] }[] {
  return (odds ?? []).flatMap((row, i) => {
    const top = Math.max(...row);
    const costs = row.flatMap((share, c) => (share === top ? [c + 1] : []));
    const showing = row.filter((share) => share > 0).length;
    return costs.length === 1 && showing >= 2 ? [{ level: i + 1, cost: costs[0], row }] : [];
  });
}

export const makeCommonCost: Maker = (kit, rng) => {
  const at = pick(rng, oddsLevels(kit.shopOdds));
  if (!at) return null;
  const { level, cost, row } = at;
  const percents = row.flatMap((share, c) => (share > 0 ? [`${c + 1}-cost ${Math.round(share * 100)}%`] : []));
  const costs = row.map((_, c) => c + 1);
  return {
    key: `common-cost:${level}`,
    kind: "common-cost",
    subject: KIND_SUBJECT["common-cost"],
    prompt: `You're level ${level}. Which unit cost shows up most in your shop?`,
    context: "Your level sets the odds of each unit cost in the shop.",
    picture: { type: "facts", facts: [{ label: "Your level", value: String(level) }] },
    options: costs.map((c) => ({ id: `c${c}`, text: `${c}-cost units` })),
    keepOrder: true,
    correctOptionId: `c${cost}`,
    explanation: `At level ${level} the shop shows ${listWords(percents)}, so ${cost}-cost units come up most.`,
    optionNotes: Object.fromEntries(
      costs.filter((c) => c !== cost).map((c) => [`c${c}`, row[c - 1] > 0 ? `At level ${level}, ${c}-cost units are only ${Math.round(row[c - 1] * 100)}% of the shop.` : `At level ${level}, ${c}-cost units never show.`]),
    ),
    takeaway: "Your level sets which costs your shop shows: to find pricier units, level up first, then roll.",
  };
};

// ---------------------------------------------------------------------------
// Shop and upgrades: copies still needed for the next star

/** "a 2-star and one more copy", "two 2-stars", "two copies". */
function ownedWords(name: string, n: number, per: number): string {
  const twos = Math.floor(n / per);
  const ones = n % per;
  const count = (k: number) => (k === 1 ? "one" : k === 2 ? "two" : String(k));
  const parts = [
    ...(twos > 0 ? [twos === 1 ? `a 2-star ${name}` : `${count(twos)} 2-star ${name}s`] : []),
    ...(ones > 0 ? [twos > 0 ? `${count(ones)} more ${ones === 1 ? "copy" : "copies"}` : `${count(ones)} ${ones === 1 ? "copy" : "copies"} of ${name}`] : []),
  ];
  return listWords(parts);
}

export const makeCopiesLeft: Maker = (kit, rng) => {
  const { copiesToUpgrade: per, copiesForThreeStar: all } = kit.rules;
  const unit = pick(rng, kit.units.filter((u) => u.cost <= CHEAP));
  if (!unit || per < 2 || all <= per) return null;
  const n = 1 + Math.floor(rng() * (all - 1));
  const target = n < per ? 2 : 3;
  const need = (target === 2 ? per : all) - n;
  const options = numberOptions(rng, need, [need - 2, need - 1, need + 1, need + 2, need + per], 3, need === 1 ? "copy" : "copies", 1);
  if (!options) return null;
  // Option text says "copy" or "copies" by its own number.
  for (const o of options) {
    const k = Number(o.id.slice(1));
    o.text = `${k} ${k === 1 ? "copy" : "copies"}`;
  }
  const stars = [...Array.from({ length: Math.floor(n / per) }, () => 2), ...Array.from({ length: n % per }, () => 1)];
  return {
    key: `copies-left:${n}`,
    kind: "copies-left",
    subject: KIND_SUBJECT["copies-left"],
    prompt: `You own ${ownedWords(unit.name, n, per)}. How many more copies do you need for a ${target}-star?`,
    picture: { type: "copies", unit, stars },
    options,
    correctOptionId: `n${need}`,
    explanation:
      target === 2
        ? `${per} copies make a 2-star. You have ${n}, so ${need} more.`
        : `${per} copies make a 2-star and ${per} 2-stars make a 3-star, so a 3-star takes ${all} copies. You have ${n}, so ${need} more.`,
    takeaway: `${per} copies make a 2-star and ${all} make a 3-star: count what you own before you roll for more.`,
  };
};

// ---------------------------------------------------------------------------
// Shop and upgrades: what selling gives back (data/rules.json sell rules)

export const makeSellBack: Maker = (kit, rng) => {
  const r = kit.rules;
  const unit = pick(rng, kit.units.filter((u) => u.cost >= r.minUnitCost && u.cost <= r.maxUnitCost));
  if (!unit) return null;
  const stars = 1 + Math.floor(rng() * 3);
  const cost = unit.cost;
  const value = sellBackFor(cost, stars, r);
  const copies = r.copiesToUpgrade ** (stars - 1);
  const paid = cost * copies;
  const options = numberOptions(rng, value, [value - 2, value - 1, value + 1, value + 2, value + 3, cost], 3, "gold", 1, [paid, paid - r.upgradedSellLoss]);
  if (!options) return null;
  let explanation: string;
  if (stars === 1) explanation = `A 1-star unit sells for what you paid, so ${unit.name} gives back its full ${cost} gold.`;
  else if (cost <= r.fullSellBackCost)
    explanation = `A ${stars}-star took ${copies} copies, ${paid} gold, and ${r.fullSellBackCost}-cost units always give back everything: ${value} gold.`;
  else explanation = `A ${stars}-star ${cost}-cost unit took ${copies} copies, ${paid} gold. An upgraded unit gives back ${r.upgradedSellLoss} less, so ${value} gold.`;
  return {
    key: `sell-back:${cost}:${stars}`,
    kind: "sell-back",
    subject: KIND_SUBJECT["sell-back"],
    prompt: `You sell a ${stars}-star ${unit.name}, a ${cost}-cost unit. How much gold do you get back?`,
    picture: { type: "copies", unit, stars: [stars] },
    options,
    correctOptionId: `n${value}`,
    explanation,
    ...(stars >= 2 && cost > r.fullSellBackCost && options.some((o) => o.id === `n${paid}`)
      ? { optionNotes: { [`n${paid}`]: `${paid} gold is what the copies cost; an upgraded ${cost}-cost unit gives back ${r.upgradedSellLoss} less.` } }
      : {}),
    takeaway: `1-star units and upgraded ${r.fullSellBackCost}-cost units sell for what you paid; other upgraded units give back ${r.upgradedSellLoss} gold less.`,
  };
};

// ---------------------------------------------------------------------------
// Gold: streak gold (data/rules.json streak steps)

export function streakGoldFor(length: number, steps: QuizKit["rules"]["streakSteps"]): number {
  let gold = 0;
  for (const step of steps) if (length >= step.from) gold = step.gold;
  return gold;
}

/**
 * `streak-gold` (Fundamentals gold lesson) asks only what that lesson teaches: where streak gold starts and its
 * most, so lengths short of the first step (nothing) and the last step's lengths (the most). `streak-steps`
 * (Intermediate "Win streaks and loss streaks") asks the steps between too, half the time.
 */
const streakQuestion =
  (which: "streak-gold" | "streak-steps"): Maker =>
  (kit, rng) => {
    const steps = kit.rules.streakSteps;
    if (steps.length === 0) return null;
    const values = [...new Set([0, ...steps.map((s) => s.gold)])];
    if (values.length < 3) return null;
    const first = steps[0].from;
    const last = steps[steps.length - 1].from;
    const ends = [...Array.from({ length: Math.max(0, first - 2) }, (_, i) => i + 2), last, last + 1, last + 2];
    const between = Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i);
    const n = pick(rng, which === "streak-steps" && between.length > 0 && rng() < 0.5 ? between : ends)!;
    const kind = rng() < 0.5 ? "win" : "loss";
    const gold = streakGoldFor(n, steps);
    const other = kind === "win" ? "loss" : "win";
    return {
      key: `${which}:${kind}:${n}`,
      kind: which,
      subject: KIND_SUBJECT[which],
      prompt: `You have ${kind === "win" ? "won" : "lost"} ${n} fights in a row. How much streak gold do you get this round?`,
      context: "The picture shows your last fights, oldest first.",
      picture: { type: "streak", results: [other, ...Array.from({ length: n }, () => kind)] },
      options: [...values].sort((a, b) => a - b).map((g) => ({ id: `g${g}`, text: g === 0 ? "None yet" : `+${g} gold` })),
      keepOrder: true,
      correctOptionId: `g${gold}`,
      explanation:
        which === "streak-steps"
          ? `${gold === 0 ? `${n} in a row is not a streak yet.` : `${n} in a row pays +${gold}.`} Streaks pay ${listWords(steps.map((s, i) => (i === 0 ? `+${s.gold} from ${s.from} in a row` : `+${s.gold} from ${s.from}`)))}, for wins and losses alike.`
          : `${gold === 0 ? `${n} in a row is not a streak yet.` : `${n} in a row pays +${gold}, the most a streak pays.`} Streak gold starts at ${first} in a row and grows to +${steps[steps.length - 1].gold} at ${last} or more, for wins and losses alike.`,
      optionNotes: Object.fromEntries(
        values
          .filter((g) => g !== gold)
          .map((g) => [`g${g}`, g === 0 ? `Streaks start paying at ${steps[0].from} in a row.` : `+${g} gold starts at ${steps.find((st) => st.gold === g)!.from} in a row.`]),
      ),
      takeaway: "Wins in a row and losses in a row both pay; mixed results pay nothing.",
    };
  };

export const makeStreakGold = streakQuestion("streak-gold");
export const makeStreakSteps = streakQuestion("streak-steps");

// ---------------------------------------------------------------------------
// Decisions: health lost in a fight (data/rules.json loss damage)

/** Stages where a loss costs some health but does not end the game on its own. */
export function lossStages(r: QuizKit["rules"]): number[] {
  return r.playerDamageBaseByStage.flatMap((base, i) => (base > 0 && base < r.startingHealth ? [i + 1] : []));
}

export function lossDamage(stage: number, unitsLeft: number, r: QuizKit["rules"]): number {
  return r.playerDamageBaseByStage[stage - 1] + unitsLeft * r.playerDamagePerUnit;
}

export const makeLossDamage: Maker = (kit, rng) => {
  const r = kit.rules;
  const stage = pick(rng, lossStages(r));
  if (stage === undefined) return null;
  const left = 1 + Math.floor(rng() * 6);
  const base = r.playerDamageBaseByStage[stage - 1];
  const damage = lossDamage(stage, left, r);
  const options = numberOptions(rng, damage, [damage - 2, damage - 1, damage + 1, damage + 2, left * r.playerDamagePerUnit], 3, "health", 1, [base]);
  if (!options) return null;
  return {
    key: `loss-damage:${stage}:${left}`,
    kind: "loss-damage",
    subject: KIND_SUBJECT["loss-damage"],
    prompt: `You lose a stage ${stage} fight with ${left} enemy ${left === 1 ? "unit" : "units"} still standing. How much health do you lose?`,
    picture: {
      type: "facts",
      facts: [
        { label: "Stage", value: String(stage) },
        { label: "Enemies left", value: String(left) },
      ],
    },
    options,
    correctOptionId: `n${damage}`,
    explanation: `A stage ${stage} loss costs ${base}, plus ${r.playerDamagePerUnit} for each enemy unit still standing: ${base} + ${left * r.playerDamagePerUnit} = ${damage}.`,
    ...(options.some((o) => o.id === `n${base}`)
      ? { optionNotes: { [`n${base}`]: `${base} is only the stage's base; each enemy unit left adds ${r.playerDamagePerUnit}.` } }
      : {}),
    takeaway: "Each enemy unit still standing costs you more health, so a close loss costs less than a big one.",
  };
};

// ---------------------------------------------------------------------------
// Augments: which card fits the moment (augment-examples.json, the lesson's fit rules)

/** The moments a question can be made from: those with a quiz block. */
const askableMoments = (kit: QuizKit) => kit.augmentMoments.filter((m) => m.quiz);

export const makeAugmentFit: Maker = (kit, rng) => {
  const m = pick(rng, askableMoments(kit));
  return m ? augmentQuestion(kit, m, rng) : null;
};

/** One question per moment with a quiz block. */
export function allAugmentFit(kit: QuizKit, rng: Rng): QuizQuestion[] {
  return askableMoments(kit).flatMap((m) => augmentQuestion(kit, m, rng) ?? []);
}

/**
 * A moment's quiz block as a question: one situation, one decision. The
 * block's short situation and direct question, its three cards (one per
 * slot), the best fit by the lesson's rules as the answer (checked when the
 * file loads), a note on each other card and the takeaway. A board is
 * pictured only when the block flags one: the units that matter, the key
 * ones marked, and the traits that matter.
 */
function augmentQuestion(kit: QuizKit, m: QuizAugmentMoment, rng: Rng): QuizQuestion | null {
  const quiz = m.quiz;
  if (!quiz) return null;
  const best = quiz.offer.find((c) => c.id === quiz.best);
  if (!best) return null;
  let picture: QuizPicture | undefined;
  if (quiz.board) {
    const { unit } = lookups(kit);
    const board = quiz.board.units.flatMap((id) => {
      const u = unit.get(id);
      return u ? [{ unit: u, marked: quiz.board!.marked.includes(id) }] : [];
    });
    // A board with a unit missing from the kit is not asked rather than shown wrong.
    if (board.length !== quiz.board.units.length) return null;
    const marked = board.filter((p) => p.marked).map((p) => p.unit.name);
    picture = {
      type: "moment",
      board,
      traitsOn: quiz.board.traits,
      label: `Your board: ${board.map((p) => p.unit.name).join(", ")}.${marked.length ? ` Marked: ${marked.join(", ")}.` : ""}`,
    };
  }
  const why = cap(best.why.replace(/^same idea:\s*/i, ""));
  return {
    key: `augment-fit:${m.id}`,
    kind: "augment-fit",
    subject: KIND_SUBJECT["augment-fit"],
    prompt: quiz.question,
    context: quiz.situation,
    ...(picture ? { picture } : {}),
    options: shuffle(rng, quiz.offer).map((c) => ({ id: c.id, text: c.name, detail: c.short, augment: c })),
    correctOptionId: best.id,
    explanation: `${best.name}${/[.!?]$/.test(best.name) ? "" : "."} ${why}`,
    optionNotes: Object.fromEntries(quiz.offer.filter((c) => c.id !== best.id).map((c) => [c.id, quiz.notes[c.id]])),
    takeaway: quiz.takeaway,
    difficulty: quiz.difficulty,
  };
}

// ---------------------------------------------------------------------------
// Boards: the carry of a saved recommended board, and an item for it

/** The kit's units and items by id, and its saved boards and augment boards looked up (made once per kit). */
const looked = new WeakMap<QuizKit, { boards: QuizBoard[]; unit: Map<string, QuizUnit>; item: Map<string, ItemView> }>();
function lookups(kit: QuizKit) {
  const cached = looked.get(kit);
  if (cached) return cached;
  const unit = new Map([...kit.units, ...kit.extraUnits].map((u) => [u.id, u]));
  const item = new Map([...kit.recipes, ...kit.components, ...kit.extraItems].map((i) => [i.id, i]));
  const boards = kit.boards.flatMap((b) => {
    const pieces = b.pieces.flatMap((p) => {
      const u = unit.get(p.unitId);
      return u ? [{ unit: u, row: p.row, col: p.col, stars: p.stars, items: p.itemIds.flatMap((id) => item.get(id) ?? []) }] : [];
    });
    // A board with a unit or item missing from the kit is left out rather than shown wrong.
    const whole = pieces.length === b.pieces.length && pieces.every((p, i) => p.items.length === b.pieces[i].itemIds.length);
    return whole ? [{ id: b.id, name: b.name, carryId: b.carryId, pieces }] : [];
  });
  const out = { boards, unit, item };
  looked.set(kit, out);
  return out;
}

/** The saved boards with their units and items. */
export function savedBoards(kit: QuizKit): QuizBoard[] {
  return lookups(kit).boards;
}

const isTankItem = (item: ItemView) => isPlainItem(item) && item.statKind === "defensive";
const isDamageItem = (item: ItemView) => isPlainItem(item) && item.statKind === "offensive";

/** The board's carry piece, when it is a damage dealer holding at least one damage item. */
function damageCarry(board: QuizBoard): QuizBoardPiece | null {
  const carry = board.pieces.find((p) => p.unit.id === board.carryId);
  if (!carry || !carry.unit.role || carry.unit.role.job === "tank") return null;
  return carry.items.some(isDamageItem) ? carry : null;
}

/** Units that could not pass for a second carry: no items, or a tank holding only tank items. */
function plainlyNotCarry(board: QuizBoard, carry: QuizBoardPiece): { tanks: QuizBoardPiece[]; bare: QuizBoardPiece[] } {
  const others = board.pieces.filter((p) => p !== carry && p.unit.name !== carry.unit.name);
  return {
    tanks: others.filter((p) => p.unit.role?.job === "tank" && p.items.length > 0 && p.items.every(isTankItem)),
    bare: others.filter((p) => p.items.length === 0),
  };
}

function boardCarryParts(board: QuizBoard, rng: Rng) {
  const carry = damageCarry(board);
  if (!carry) return null;
  const { tanks, bare } = plainlyNotCarry(board, carry);
  const picked: QuizBoardPiece[] = [];
  for (const p of [...shuffle(rng, tanks).slice(0, 1), ...shuffle(rng, bare)]) {
    if (picked.length === 3) break;
    if (!picked.some((q) => q.unit.name === p.unit.name)) picked.push(p);
  }
  return picked.length === 3 ? { carry, others: picked } : null;
}

const boardPieces = (board: QuizBoard, opts: { items: boolean; mark?: string }): QuizPiece[] =>
  board.pieces.map((p) => ({ unit: p.unit, row: p.row, col: p.col, stars: p.stars, items: opts.items ? p.items : [], marked: p.unit.id === opts.mark }));

const describeBoard = (pieces: QuizPiece[]) =>
  `The board: ${pieces
    .map((p) => `${p.unit.name}${p.stars && p.stars >= 2 ? `, ${p.stars}-star` : ""}${p.items && p.items.length > 0 ? `, holding ${listWords(p.items.map((i) => i.name))}` : ""}`)
    .join("; ")}.`;

export const makeBoardCarry: Maker = (kit, rng) => {
  const boards = savedBoards(kit).filter((b) => boardCarryParts(b, seededRng(1)) !== null);
  const board = pick(rng, boards);
  if (!board) return null;
  const parts = boardCarryParts(board, rng);
  if (!parts) return null;
  const { carry, others } = parts;
  const pieces = boardPieces(board, { items: true });
  const tank = others.find((p) => p.items.length > 0);
  return {
    key: `board-carry:${board.id}`,
    kind: "board-carry",
    subject: KIND_SUBJECT["board-carry"],
    prompt: "You're looking at a recommended board. Which unit is its carry?",
    context: "Every board is built around one carry: the unit its damage items go to.",
    picture: { type: "board", board: pieces, caption: "Picture: a recommended board, enemy side at the top", label: describeBoard(pieces) },
    options: shuffle(rng, [carry, ...others]).map((p) => ({ id: p.unit.id, text: p.unit.name, unit: p.unit })),
    correctOptionId: carry.unit.id,
    explanation: `${carry.unit.name} is the carry: it holds ${listWords(carry.items.map((i) => i.name))}.${tank ? ` ${tank.unit.name} holds tank items to stay standing in front.` : ""}`,
    optionNotes: Object.fromEntries(
      others.map((p) => [p.unit.id, p.items.length > 0 ? `${p.unit.name} holds ${listWords(p.items.map((i) => i.name))}: tank items to stay standing in front.` : `${p.unit.name} holds no items on this board.`]),
    ),
    takeaway: "To find a board's carry, look for the unit its damage items go to.",
  };
};

export const makeCarryItem: Maker = (kit, rng) => {
  // The answer is a damage item the board puts on its carry and the carry uses
  // by the plain rule (statFit good); each wrong choice is a tank item it gets
  // nothing from and that is not on its usual list (holderFit poor) and that
  // no saved board puts on it. A carry that fights up
  // close uses tank items too, so its boards are left out.
  const held = new Map(Object.entries(kit.heldItems).map(([id, items]) => [id, new Set(items)]));
  const tankItems = kit.recipes.filter(isTankItem);
  const answers = (carry: QuizBoardPiece) => carry.items.filter((i) => isDamageItem(i) && statFit(i, carry.unit) === "good");
  const misfits = (carry: QuizBoardPiece, items: ItemView[]) => {
    const mine = held.get(carry.unit.id) ?? new Set<string>();
    return items.filter((i) => !mine.has(i.id) && holderFit(i, carry.unit) === "poor");
  };
  const eligible = savedBoards(kit).filter((b) => {
    const carry = damageCarry(b);
    return carry && held.has(carry.unit.id) && answers(carry).length > 0 && misfits(carry, tankItems).length >= 3;
  });
  const board = pick(rng, eligible);
  if (!board) return null;
  const carry = damageCarry(board)!;
  const answer = pick(rng, answers(carry))!;
  const boardTankItems = board.pieces.filter((p) => p !== carry).flatMap((p) => p.items.filter(isTankItem));
  const wrong: ItemView[] = [];
  for (const item of [...shuffle(rng, misfits(carry, boardTankItems)), ...shuffle(rng, misfits(carry, tankItems))]) {
    if (wrong.length === 3) break;
    if (!wrong.some((w) => w.name === item.name) && item.name !== answer.name) wrong.push(item);
  }
  if (wrong.length < 3) return null;
  const pieces = boardPieces(board, { items: false, mark: carry.unit.id });
  const words = answer.statWords && answer.statWords.length > 0 ? listWords(answer.statWords) : "damage";
  return {
    key: `carry-item:${carry.unit.id}:${answer.id}`,
    kind: "carry-item",
    subject: KIND_SUBJECT["carry-item"],
    prompt: carry.unit.role
      ? `Your carry, ${carry.unit.name}, is ${withArticle(roleName(carry.unit.role))}, outlined on the board. Which item belongs on it?`
      : `Your carry, ${carry.unit.name}, is outlined on the board. Which item belongs on it?`,
    picture: { type: "board", board: pieces, caption: "Picture: a recommended board, the carry outlined", label: describeBoard(pieces), focus: { unit: carry.unit, words: "the carry, outlined" } },
    options: shuffle(rng, [answer, ...wrong]).map((item) => ({ id: item.id, text: item.name, item })),
    correctOptionId: answer.id,
    // Lead with what the carry needs for its job, then what the answer gives towards it (lib/game/item-fit).
    explanation: `${
      (carry.unit.role && needSentence(carry.unit, roleName(carry.unit.role))) ?? ""
    } ${fitReason(answer, carry.unit, carry.items.filter((i) => i.id !== answer.id && isDamageItem(i))) ?? `${answer.name} gives ${words}.`} The others give ${listWords([...new Set(wrong.flatMap((w) => w.statWords ?? []))])}, which keep a front-line unit standing but add nothing to how ${carry.unit.name} deals damage.`.trim(),
    optionNotes: Object.fromEntries(
      wrong.map((w) => [w.id, `${w.name} gives ${listWords(w.statWords ?? [])}: toughness for a unit in front. ${carry.unit.name} needs ${needWords(carry.unit) || "damage"} to do its job.`]),
    ),
    takeaway: "Ask what your carry needs to do its job, such as mana, attack speed or its damage stat, then build the item that gives it.",
  };
};

// ---------------------------------------------------------------------------
// Advanced scenarios (data/sets/<set>/advanced-quiz.json): one question each

/** The facts row of a moment: round, level, experience towards the next level (when given), health, gold and streak. */
function momentFacts(f: { round: string; level: number; health: number; gold: number; streak: number; xp?: { have: number; need: number } }) {
  return [
    { label: "Round", value: f.round },
    { label: "Level", value: String(f.level) },
    ...(f.xp ? [{ label: "XP", value: `${f.xp.have}/${f.xp.need}` }] : []),
    { label: "Health", value: String(f.health) },
    { label: "Gold", value: String(f.gold) },
    { label: "Streak", value: f.streak === 0 ? "None" : `${Math.abs(f.streak)} ${f.streak > 0 ? "W" : "L"}` },
  ];
}

/** A scenario as a question, or null when a unit or item it pictures is missing from the kit. */
export function scenarioQuestion(kit: QuizKit, s: QuizScenarioData, rng: Rng): QuizQuestion | null {
  const { unit, item } = lookups(kit);
  const present = <T>(list: (T | undefined)[]): list is T[] => list.every((x) => x !== undefined);
  const board = s.board.map((p) => {
    const u = unit.get(p.unitId);
    const items = p.itemIds.map((id) => item.get(id));
    return u && present(items) ? { unit: u, row: p.row, col: p.col, stars: p.stars, items } : undefined;
  });
  const bench = s.bench.map((b) => (unit.get(b.unitId) ? { unit: unit.get(b.unitId)!, stars: b.stars } : undefined));
  const components = s.components.map((id) => item.get(id));
  const items = s.items.map((id) => item.get(id));
  const options = s.options.map((o): QuizOption | undefined => {
    const u = o.unitId ? unit.get(o.unitId) : undefined;
    const i = o.itemId ? item.get(o.itemId) : undefined;
    if ((o.unitId && !u) || (o.itemId && !i)) return undefined;
    const detail = i?.madeFromText ?? (u ? `${u.cost}-cost unit${u.role ? ` · ${roleName(u.role)}` : ""}` : undefined);
    return { id: o.id, text: o.text, ...(detail ? { detail } : {}), ...(u ? { unit: u } : {}), ...(i ? { item: i } : {}) };
  });
  if (!present(board) || !present(bench) || !present(components) || !present(items) || !present(options)) return null;
  const pieces: QuizPiece[] = board;
  return {
    key: `${s.kind}:${s.id}`,
    kind: s.kind,
    subject: s.subject,
    prompt: s.prompt,
    context: s.context,
    picture: { type: "scenario", facts: momentFacts(s.facts), board: pieces, bench, components, items, traitsOn: s.traitsOn, label: describeBoard(pieces) },
    options: shuffle(rng, options),
    correctOptionId: s.answer,
    explanation: s.explanation,
    optionNotes: Object.fromEntries(s.options.filter((o) => o.id !== s.answer).map((o) => [o.id, o.note])),
    answerNote: s.options.find((o) => o.id === s.answer)?.note,
    takeaway: s.takeaway,
    lesson: s.lesson,
    difficulty: s.difficulty,
  };
}

/** Every question the kit's scenarios of one kind make. */
export const scenarioPool = (kind: ScenarioKind) => (kit: QuizKit, rng: Rng) =>
  kit.advanced.filter((s) => s.kind === kind).flatMap((s) => scenarioQuestion(kit, s, rng) ?? []);

// ---------------------------------------------------------------------------
// Every generated kind

export const MAKERS: Record<GeneratedKind, Maker> = {
  "parts-make": makePartsMake,
  "who-holds-it": makeWhoHoldsIt,
  "completes-trait": makeCompletesTrait,
  "level-or-roll": makeLevelOrRoll,
  "keep-interest": makeKeepInterest,
  "spend-or-save": makeSpendOrSave,
  "where-stands": makeWhereStands,
  "role-stands": makeRoleStands,
  "who-moves": makeWhoMoves,
  "common-cost": makeCommonCost,
  "copies-left": makeCopiesLeft,
  "sell-back": makeSellBack,
  "streak-gold": makeStreakGold,
  "streak-steps": makeStreakSteps,
  "loss-damage": makeLossDamage,
  "augment-fit": makeAugmentFit,
  "board-carry": makeBoardCarry,
  "carry-item": makeCarryItem,
};
