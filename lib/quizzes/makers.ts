import { HEALTH_BANDS, QUIZ } from "@/config/quiz";
import { damageFit } from "@/lib/game/item-fit";
import { seededRng, type Rng } from "@/lib/game/sandbox";
import { MOVES, MOVE_WORDS, allSituations, decide, describeSituation, isClearCut, situationKey } from "@/lib/lessons/spend-or-save";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import {
  KIND_SUBJECT,
  type QuizKind,
  type QuizKit,
  type QuizOption,
  type QuizPiece,
  type QuizQuestion,
  type QuizSubject,
} from "./types";

/**
 * Quiz question makers. Pure and seeded: the same kit and seed always give
 * the same questions. Units, traits and items come from the set's catalogue
 * by data (cost, range, traits, recipes, item stats), never by name; numbers
 * come from data/rules.json; "level or roll" moments are authored.
 */

export type Maker = (kit: QuizKit, rng: Rng) => QuizQuestion | null;

/** Units costing this much or less are used for the small boards. */
const CHEAP = 3;
const COLS = 7;

function pick<T>(rng: Rng, list: readonly T[]): T | undefined {
  return list.length === 0 ? undefined : list[Math.floor(rng() * list.length)];
}

function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "a", "a and b", "a, b and c". */
export function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Units in front (row 0) and behind (row 3), centred. */
function placeBoard(units: UnitView[]): QuizPiece[] {
  const row = (list: UnitView[], r: number) => {
    const start = Math.max(0, Math.floor((COLS - list.length) / 2));
    return list.map((unit, i) => ({ unit, row: r, col: start + i }));
  };
  return [...row(units.filter((u) => !u.ranged), 0), ...row(units.filter((u) => u.ranged), 3)];
}

const partKey = (a: string, b: string) => [a, b].sort().join("+");

// ---------------------------------------------------------------------------
// Items: what two parts make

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
    subject: "items",
    prompt: same ? `Two copies of ${a.name}: what do they make?` : `${a.name} and ${b.name}: what do they make?`,
    context: "You picked up two item parts.",
    picture: { type: "parts", parts: [a, b] },
    options,
    correctOptionId: answer.id,
    explanation: `${a.name} + ${b.name} make ${answer.name}. In a game, point at an item part to see what it makes.`,
  };
};

// ---------------------------------------------------------------------------
// Items: who should hold it

/** Items whose stats are clearly defensive or clearly offensive (the fetch script saves them). */
export function holdableItems(kit: QuizKit): ItemView[] {
  return kit.recipes.filter((item) => item.statKind && item.statWords && item.statWords.length > 0);
}

/** Prefer the units that pass `best`; fall back to the whole list when none do (a set without roles). */
function preferred(units: UnitView[], best: (u: UnitView) => boolean): UnitView[] {
  const top = units.filter(best);
  return top.length > 0 ? top : units;
}

const BACK_JOBS = new Set(["marksman", "caster"]);

export const makeWhoHoldsIt: Maker = (kit, rng) => {
  const parts = new Map(kit.components.map((c) => [c.id, c]));
  const item = pick(rng, holdableItems(kit));
  if (!item) return null;
  // One clear answer: the front unit is a tank, and the back unit is a marksman or
  // caster whose damage type suits an offensive item (lesson "Know each unit's role").
  const melee = pick(
    rng,
    preferred(kit.units.filter((u) => !u.ranged && u.cost <= CHEAP), (u) => u.role?.job === "tank"),
  );
  const ranged = pick(
    rng,
    preferred(
      kit.units.filter((u) => u.ranged && u.cost <= CHEAP),
      (u) => !!u.role && BACK_JOBS.has(u.role.job) && (item.statKind !== "offensive" || damageFit(item, u) === "fits"),
    ),
  );
  if (!melee || !ranged) return null;
  const [a, b] = item.recipe!.map((p) => parts.get(p.id)!) as [ItemView, ItemView];
  const front: QuizOption = { id: "front", text: `${melee.name}, in the front row`, detail: "Melee: fights up close", unit: melee };
  const back: QuizOption = { id: "back", text: `${ranged.name}, in the back row`, detail: "Ranged: attacks from a distance", unit: ranged };
  const bench: QuizOption = { id: "bench", text: "Keep it on the bench for now" };
  const defensive = item.statKind === "defensive";
  const words = listWords(item.statWords!);
  const one = item.statWords!.length === 1;
  return {
    key: `who-holds-it:${item.id}`,
    kind: "who-holds-it",
    subject: "items",
    prompt: `You made ${item.name}. Who should hold it?`,
    context: `It gives ${words}. Your board: ${melee.name} in front, ${ranged.name} behind.`,
    picture: { type: "holder", parts: [a, b], item, board: placeBoard([melee, ranged]) },
    options: [...shuffle(rng, [front, back]), bench],
    correctOptionId: defensive ? "front" : "back",
    explanation: defensive
      ? `${item.name} gives ${words}, which ${one ? "keeps" : "keep"} a unit standing. It helps most on ${melee.name}, the front unit that takes the hits. An item on the bench helps nobody.`
      : `${item.name} gives ${words}, which ${one ? "adds" : "add"} damage. It helps most on ${ranged.name}, your damage dealer in the back row. An item on the bench helps nobody.`,
  };
};

// ---------------------------------------------------------------------------
// Traits: which unit switches the trait on

export const makeCompletesTrait: Maker = (kit, rng) => {
  const has = (u: UnitView, id: string) => u.traits.some((t) => t.id === id) || (u.forms ?? []).some((f) => f.traits.some((t) => t.id === id));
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
    subject: "traits",
    prompt: `Which unit in the shop switches ${trait.name} on?`,
    context: `${trait.name} switches on at ${first} units. You have ${have} on the board.`,
    picture: { type: "trait", trait: { id: trait.id, name: trait.name, iconUrl: trait.iconUrl, breakpoint: first }, board: placeBoard(board) },
    options,
    correctOptionId: answer.id,
    explanation: `${answer.name} has ${trait.name}. Put it on the board and you have ${first} units with ${trait.name}, which switches the trait on.`,
  };
};

// ---------------------------------------------------------------------------
// Levelling: buy experience, refresh the shop, or save (authored moments)

export const LEVEL_OR_ROLL_OPTIONS: QuizOption[] = [
  { id: "level", text: "Buy experience" },
  { id: "roll", text: "Refresh the shop" },
  { id: "save", text: "Hold" },
];

export const makeLevelOrRoll: Maker = (kit, rng) => {
  const s = pick(rng, kit.scenarios);
  if (!s) return null;
  return {
    key: `level-or-roll:${s.id}`,
    kind: "level-or-roll",
    subject: "levelling",
    prompt: "What would you do with your gold this round?",
    context: s.context,
    picture: {
      type: "facts",
      facts: [
        { label: "Stage", value: s.stage },
        { label: "Health", value: String(s.health) },
        { label: "Gold", value: String(s.gold) },
        { label: "Level", value: String(s.level) },
        { label: "Pairs", value: String(s.pairs) },
      ],
    },
    options: LEVEL_OR_ROLL_OPTIONS.map((o) => ({ ...o })),
    correctOptionId: s.answer,
    explanation: s.explanation,
  };
};

// ---------------------------------------------------------------------------
// Gold: spend without losing interest

export function interestFor(gold: number, rules: QuizKit["rules"]): number {
  return Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);
}

/** Gold you can spend and still earn the same interest. */
export function spendableKeepingInterest(gold: number, rules: QuizKit["rules"]): number {
  const keep = Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerGold, rules.maxInterestGold);
  return gold - keep;
}

export const makeKeepInterest: Maker = (kit, rng) => {
  const r = kit.rules;
  // Amounts where some gold is free to spend: not a whole step, or above the cap.
  const top = r.maxInterestGold + 2 * r.interestPerGold;
  const amounts: number[] = [];
  for (let g = r.interestPerGold + 1; g < top; g++) if (spendableKeepingInterest(g, r) > 0) amounts.push(g);
  const gold = pick(rng, amounts);
  if (gold === undefined) return null;
  const spend = spendableKeepingInterest(gold, r);
  const keep = gold - spend;
  const interest = interestFor(gold, r);
  const wrong = [spend + r.interestPerGold, gold, spend - r.interestPerGold, Math.floor(gold / 2)].filter(
    (n, i, all) => n >= 0 && n <= gold && n !== spend && all.indexOf(n) === i,
  );
  if (wrong.length < 2) return null;
  const values = shuffle(rng, [spend, ...wrong.slice(0, 2)]);
  const capped = gold >= r.maxInterestGold;
  return {
    key: `keep-interest:${gold}`,
    kind: "keep-interest",
    subject: "gold",
    prompt: `You hold ${gold} gold. How much can you spend and still earn the same interest?`,
    context: `Interest: +${r.interestPerStep} for every ${r.interestPerGold} gold you hold, up to +${r.maxInterest} at ${r.maxInterestGold} gold.`,
    picture: { type: "gold", gold },
    options: values.map((n) => ({ id: `g${n}`, text: `${n} gold` })),
    correctOptionId: `g${spend}`,
    explanation: capped
      ? `Interest stops at +${r.maxInterest} once you hold ${r.maxInterestGold} gold. Keep ${keep} and the other ${spend} are free to spend.`
      : `${gold} gold holds ${keep / r.interestPerGold} full ${r.interestPerGold}s, so it pays +${interest}. Keep ${keep} and you can spend ${spend} without losing any interest.`,
  };
};

// ---------------------------------------------------------------------------
// Decisions: spend or save, decided by health (the "Spend or save?" lesson's table)

export const SPEND_OR_SAVE_OPTIONS: QuizOption[] = MOVES.map((move) => ({ id: move, text: MOVE_WORDS[move] }));

export const makeSpendOrSave: Maker = (_kit, rng) => {
  // Only moments with one defensible answer (see isClearCut).
  const s = pick(rng, allSituations().filter(isClearCut));
  if (!s) return null;
  const { move, reason } = decide(s);
  const health = HEALTH_BANDS.example[s.health];
  return {
    key: `spend-or-save:${situationKey(s)}`,
    kind: "spend-or-save",
    subject: "decisions",
    prompt: "What is the best move?",
    context: `${describeSituation(s)} Your health is ${health}.`,
    picture: {
      type: "facts",
      facts: [
        { label: "Health", value: String(health) },
        { label: "Gold", value: s.gold === "lot" ? "A lot" : "A little" },
        { label: "Pairs", value: s.pairs ? "Several" : "None" },
        { label: "Unit waiting", value: s.unitReady ? "Yes" : "No" },
        { label: "Win streak", value: s.winStreak ? "Long" : "No" },
      ],
    },
    options: SPEND_OR_SAVE_OPTIONS.map((o) => ({ ...o })),
    correctOptionId: move,
    explanation: `${MOVE_WORDS[move]}. ${reason}`,
  };
};

// ---------------------------------------------------------------------------
// Runs

export const MAKERS: Record<QuizKind, Maker> = {
  "parts-make": makePartsMake,
  "who-holds-it": makeWhoHoldsIt,
  "completes-trait": makeCompletesTrait,
  "level-or-roll": makeLevelOrRoll,
  "keep-interest": makeKeepInterest,
  "spend-or-save": makeSpendOrSave,
};

const KINDS = Object.keys(MAKERS) as QuizKind[];

/** Kinds this kit can make questions for (a set without saved item stats has no "who holds it"). */
export function availableKinds(kit: QuizKit): QuizKind[] {
  return KINDS.filter((kind) => MAKERS[kind](kit, seededRng(1)) !== null);
}

export type RunChoice = QuizSubject | "mixed";

/**
 * A run of questions: one subject, or "mixed" (every kind the kit allows,
 * taken in turns). No question repeats within a run. May return fewer than
 * `count` when the kit cannot make enough different ones.
 */
export function makeRun(kit: QuizKit, choice: RunChoice, seed: number, count: number = QUIZ.questionsPerRun): QuizQuestion[] {
  const rng = seededRng(seed);
  const kinds = availableKinds(kit).filter((k) => choice === "mixed" || KIND_SUBJECT[k] === choice);
  if (kinds.length === 0) return [];
  const order = shuffle(rng, kinds);
  const questions: QuizQuestion[] = [];
  const seen = new Set<string>();
  for (let turn = 0; questions.length < count && turn < count * 12; turn++) {
    const question = MAKERS[order[turn % order.length]](kit, rng);
    if (!question || seen.has(question.key)) continue;
    seen.add(question.key);
    questions.push(question);
  }
  return questions;
}
