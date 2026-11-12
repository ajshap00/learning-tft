/**
 * "How to play it" for a recommended board: short coach-style steps (Plan,
 * Early, Middle, Late) and fact lines, built only from facts saved in
 * data/sets/<set>/meta-boards.json (the source guide's structured fields:
 * style, early units, late swaps, carousel items, augment kinds; the
 * reroll level), the shown board, the set catalogue (names, costs, traits,
 * breakpoints, shop odds, what a unit's own trait or an emblem changes) and
 * data/rules.json. No source text is used.
 *
 * Every sentence carries the facts it states (`facts`), so `checkTips` can
 * test the whole set against the board: a wrong or repeated fact fails a
 * test instead of reaching a reader. When a fact is missing the sentence is
 * left out. Never says which item goes on which unit (the picture shows
 * that). Pure: no files, no names in code.
 */

export type StyleKind = "fast-level" | "reroll" | "slow-roll" | "other";
/** A source style string read into a plain form (scripts/lib/meta-boards.mjs `parseStyle`). */
export type StyleFacts = { raw: string; kind: StyleKind; level?: number; carryCost?: number };

/**
 * A unit as the tips need it: catalogue name, cost and traits, and its stars
 * on the board. `slots`: team spaces it takes (more than 1 when its own trait
 * says so). `bonus`: extra count it adds to a trait (its own trait says so).
 * `emblemTraitIds`: traits it gains from an emblem it holds in the picture
 * (already in `traitIds`).
 */
export type TipUnit = {
  id: string;
  name: string;
  cost: number;
  stars: number;
  traitIds: string[];
  slots?: number;
  bonus?: Record<string, number>;
  emblemTraitIds?: string[];
};
/** A trait as the tips need it; `members` is how many units in the set carry it. */
export type TipTrait = { id: string; name: string; breakpoints: number[]; members: number };
export type TipUpgrade = { unit: TipUnit; replaces: TipUnit } | { unit: TipUnit; atLevel: number };

export type TipInput = {
  /** The shown board. */
  board: TipUnit[];
  carryId: string;
  style: StyleFacts | null;
  /** Level the board rerolls at (another source's tag), or null. */
  rollLevel: number | null;
  /** The source's early board, with who holds items early. Empty when unknown. */
  early: (TipUnit & { holdsItems?: boolean })[];
  upgrades: TipUpgrade[];
  traits: TipTrait[];
  /** Shop odds per level (level 1 first, costs 1 to 5), or null. */
  shopOdds: number[][] | null;
  /** Copies a 3-star takes (data/rules.json), or null. */
  copiesForThreeStar: number | null;
  /** Gold that earns the most interest (data/rules.json), or null. */
  maxInterestGold: number | null;
  /**
   * Things on the board the tips could not read but that change the level or
   * trait counts (an emblem whose trait is unknown, an item or trait text
   * about team size or slots that was not understood). Each one fails
   * `checkTips`, so a level or trait count cannot be silently wrong.
   */
  unread?: string[];
};

/** What a sentence claims, so the checker can test it. */
export type TipFact =
  | { kind: "unit"; id: string }
  | { kind: "cost"; id: string; cost: number }
  | { kind: "trait"; id: string; reaches: number; over: "early" | "board" }
  | { kind: "level"; level: number; is: "style" | "roll" | "board" | "extra" }
  | { kind: "three-star"; id: string }
  | { kind: "odds"; level: number; cost: number; per100: number; best?: true }
  | { kind: "copies"; copies: number }
  | { kind: "gold"; gold: number }
  /** The unit takes `slots` team spaces and adds `bonus` to traits (its own trait says so). */
  | { kind: "slots"; id: string; slots: number }
  /** The unit holds items early on (the source marks it). */
  | { kind: "holds"; id: string }
  /** Early units that are not on the full board. */
  | { kind: "leaves"; ids: string[] }
  /** `in` can take `out`'s place; `ifMissing`: only if the player does not find `out`. */
  | { kind: "swap"; in: string; out: string; ifMissing?: true }
  /** A trait count that includes an emblem in the picture, and the step without it. */
  | { kind: "emblem"; traitId: string; with: number; without: number };

export type TipSentence = { text: string; facts: TipFact[] };
export type StepLabel = "Plan" | "Early" | "Middle" | "Late";
export type PlayStep = { label: StepLabel; text: string; sentences: TipSentence[] };

/** Most traits named in one sentence. */
const TRAITS_PER_SENTENCE = 3;
/** Most traits the Late step names for the full board. */
const LATE_TRAITS = 2;

const listWords = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
const names = (units: TipUnit[]) => listWords(units.map((u) => u.name));
const unitFacts = (units: TipUnit[]): TipFact[] => units.map((u) => ({ kind: "unit", id: u.id }));
const byCost = (a: TipUnit, b: TipUnit) => a.cost - b.cost || a.name.localeCompare(b.name);
const uniqueUnits = <T extends { id: string }>(units: T[]) => [...new Map(units.map((u) => [u.id, u])).values()];

/** Units per trait, each different unit once, plus what a unit's own trait adds. */
export function traitCounts(units: { id: string; traitIds: string[]; bonus?: Record<string, number> }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const unit of uniqueUnits(units)) {
    for (const id of unit.traitIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const [id, n] of Object.entries(unit.bonus ?? {})) counts.set(id, (counts.get(id) ?? 0) + n);
  }
  return counts;
}

/** Team spaces a group of units fills, so the level it needs. */
export const spacesOf = (units: { id: string; slots?: number }[]) => uniqueUnits(units).reduce((sum, u) => sum + (u.slots ?? 1), 0);

/** Highest breakpoint a count reaches, or 0. */
export const reachedAt = (breakpoints: number[], count: number) => breakpoints.filter((n) => n <= count).pop() ?? 0;

/**
 * Traits worth naming for a group of units: switched on (first breakpoint
 * reached), a first breakpoint of 2 or more and more than one unit in the
 * set (a one-unit trait is on by itself and says nothing). Highest reached
 * breakpoint first.
 */
export function namedTraits(units: TipUnit[], traits: TipTrait[]): { trait: TipTrait; reaches: number }[] {
  const counts = traitCounts(units);
  return traits
    .filter((t) => t.members > 1 && (t.breakpoints[0] ?? 0) >= 2)
    .map((trait) => ({ trait, reaches: reachedAt(trait.breakpoints, counts.get(trait.id) ?? 0) }))
    .filter((t) => t.reaches > 0)
    .sort((a, b) => b.reaches - a.reaches || a.trait.name.localeCompare(b.trait.name));
}

/** Shop chance of a cost at a level, per 100 slots, or null. */
function per100(odds: number[][] | null, level: number, cost: number): number | null {
  const value = odds?.[level - 1]?.[cost - 1];
  return typeof value === "number" ? Math.round(value * 100) : null;
}

/** The level whose shop shows a cost most often, or null. */
function bestLevelFor(odds: number[][] | null, cost: number): number | null {
  if (!odds || odds.length === 0) return null;
  let best = 0;
  odds.forEach((row, i) => {
    if ((row[cost - 1] ?? 0) > (odds[best][cost - 1] ?? 0)) best = i;
  });
  return (odds[best][cost - 1] ?? 0) > 0 ? best + 1 : null;
}

/**
 * What a fast-level board rerolls for at its level: the carry when the
 * style names its cost and the carry costs that; otherwise the board's
 * units of the stated cost, or of its dearest cost when none is stated.
 */
export function rollTargets(input: TipInput, carry: TipUnit): TipUnit[] {
  const style = input.style;
  if (style?.kind !== "fast-level") return [];
  if (style.carryCost && carry.cost === style.carryCost) return [carry];
  const cost = style.carryCost ?? Math.max(...input.board.map((u) => u.cost));
  return uniqueUnits(input.board.filter((u) => u.cost === cost)).sort(byCost);
}

function planStep(input: TipInput, carry: TipUnit, threeStars: TipUnit[]): TipSentence[] {
  const { style, shopOdds, copiesForThreeStar: copies } = input;
  const out: TipSentence[] = [];
  const copiesFact: TipFact[] = copies ? [{ kind: "copies", copies }] : [];
  const spaces = spacesOf(input.board);

  if (style?.kind === "fast-level" && style.level) {
    const level = style.level;
    out.push({
      text: `This is a fast ${level} board: you save gold early and spend it on levelling up rather than on rerolls (fresh shops).`,
      facts: [],
    });
    const targets = rollTargets(input, carry);
    if (targets.length > 0) {
      const cost = targets[0].cost;
      const now = per100(shopOdds, level, cost);
      const before = per100(shopOdds, level - 1, cost);
      const reason = now !== null && before !== null && now > before;
      out.push({
        text: `At level ${level}, spend your savings on rerolls to find ${names(targets)}${
          reason ? `, since ${cost}-cost units fill ${now} in 100 shop slots there, against ${before} at level ${level - 1}` : ""
        }.`,
        facts: [
          { kind: "level", level, is: "style" },
          ...unitFacts(targets),
          ...targets.map((u): TipFact => ({ kind: "cost", id: u.id, cost })),
          ...(reason ? [{ kind: "odds", level, cost, per100: now } as TipFact, { kind: "odds", level: level - 1, cost, per100: before } as TipFact] : []),
        ],
      });
    } else {
      out.push({ text: `Once you reach level ${level}, spend your savings on rerolls.`, facts: [{ kind: "level", level, is: "style" }] });
    }
    return out;
  }

  if (style?.kind === "reroll") {
    const level = input.rollLevel;
    const cost = style.carryCost;
    const chance = level && cost ? per100(shopOdds, level, cost) : null;
    if (level) {
      const best = cost !== undefined && bestLevelFor(shopOdds, cost) === level && chance !== null;
      out.push({
        text: `This is a reroll board: you stay at level ${level}${
          best ? `, where ${cost}-cost units show up most (${chance} in 100 shop slots),` : ""
        } and spend gold on rerolls (fresh shops), not levels.`,
        facts: [{ kind: "level", level, is: "roll" }, ...(best ? [{ kind: "odds", level, cost: cost!, per100: chance!, best: true } as TipFact] : [])],
      });
    } else {
      out.push({
        text: "This is a reroll board: you stay at a low level and spend gold on rerolls (fresh shops), not levels.",
        facts: [],
      });
    }
    if (threeStars.length > 0) {
      // Levelling up afterwards is only said when the full board needs more spaces than the reroll level gives.
      const levelUp = level !== null && spaces > level;
      out.push({
        text: `${copies ? `Each 3-star takes ${copies} copies, so keep` : "Keep"} rolling until ${names(threeStars)} ${threeStars.length > 1 ? "reach" : "reaches"} 3 stars${
          levelUp ? `, then level up to ${spaces} to fit the full board` : level === null ? ", then level up to fit the rest of the board" : ""
        }.`,
        facts: [
          ...copiesFact,
          ...unitFacts(threeStars),
          ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id })),
          ...(levelUp ? [{ kind: "level", level: spaces, is: "board" } as TipFact] : []),
        ],
      });
    }
    return out;
  }

  if (style?.kind === "slow-roll" && style.level) {
    const gold = input.maxInterestGold;
    out.push({
      text: `This is a slow-roll board: at level ${style.level} you reroll a little every round${
        gold ? ` with only the gold above ${gold}, so you still earn the most interest` : ""
      }.`,
      facts: [{ kind: "level", level: style.level, is: "style" }, ...(gold ? [{ kind: "gold", gold } as TipFact] : [])],
    });
    if (threeStars.length > 0) {
      out.push({
        text: `Keep going until ${names(threeStars)} ${threeStars.length > 1 ? "reach" : "reaches"} 3 stars.`,
        facts: [...unitFacts(threeStars), ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id }))],
      });
    }
    return out;
  }

  // No style claim: the carry and the 3-star targets only.
  out.push({
    text: `Build the board around ${carry.name}${
      threeStars.length > 0 ? `, and aim to get ${names(threeStars)} to 3 stars${copies ? `, which takes ${copies} copies each` : ""}` : ""
    }.`,
    facts: [
      { kind: "unit", id: carry.id },
      ...unitFacts(threeStars),
      ...threeStars.map((u): TipFact => ({ kind: "three-star", id: u.id })),
      ...(threeStars.length > 0 ? copiesFact : []),
    ],
  });
  return out;
}

/** "Riftbeast its 7-unit step" style words for traits a group reaches. */
const stepWords = (list: { trait: TipTrait; reaches: number }[]) =>
  listWords(list.map((t, i) => (i === 0 ? `${t.trait.name} reaches its ${t.reaches}-unit step` : `${t.trait.name} its ${t.reaches}-unit step`)));

/** Builds the steps. Steps with nothing true to say are left out. */
export function playSteps(input: TipInput): PlayStep[] {
  const carry = input.board.find((u) => u.id === input.carryId);
  if (!carry) return [];
  const board = uniqueUnits(input.board);
  const boardIds = new Set(board.map((u) => u.id));
  const spaces = spacesOf(board);
  const threeStars = board.filter((u) => u.stars >= 3).sort(byCost);
  const targets = rollTargets(input, carry);
  const steps: { label: StepLabel; sentences: TipSentence[] }[] = [];

  const plan = planStep(input, carry, threeStars);
  steps.push({ label: "Plan", sentences: plan });
  const planFacts = plan.flatMap((s) => s.facts);
  const threeStarsSaid = new Set(planFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])));
  const levelsSaid = new Set(planFacts.flatMap((f) => (f.kind === "level" ? [f.level] : [])));
  /** Units the Plan sends the player looking for. */
  const searched = new Set([...targets.map((u) => u.id), ...threeStarsSaid]);

  // Early: the source's early units, the traits they switch on, who holds items.
  const early: TipSentence[] = [];
  const earlyUnits = uniqueUnits(input.early);
  const earlyTraits = namedTraits(earlyUnits, input.traits).slice(0, TRAITS_PER_SENTENCE);
  if (earlyUnits.length > 0) {
    early.push({
      text: `Early on, play ${names(earlyUnits)} when the shop offers them${
        earlyTraits.length > 0 ? `: together they switch on ${listWords(earlyTraits.map((t) => t.trait.name))}` : ""
      }.`,
      facts: [
        ...unitFacts(earlyUnits),
        ...earlyTraits.map((t): TipFact => ({ kind: "trait", id: t.trait.id, reaches: t.reaches, over: "early" })),
      ],
    });
    const holder = input.early.find((u) => u.holdsItems && u.id !== carry.id);
    const carryEarly = earlyUnits.some((u) => u.id === carry.id);
    if (holder && !carryEarly) {
      early.push({
        text: `${holder.name} holds your items until you find ${carry.name}, so the items help you win fights in the meantime.`,
        facts: [...unitFacts([holder, carry]), { kind: "holds", id: holder.id }],
      });
    }
  }
  if (early.length > 0) steps.push({ label: "Early", sentences: early });

  // Middle: the rest of the board in cost order, the early units that leave, 3-stars to keep buying.
  const middle: TipSentence[] = [];
  const earlyIds = new Set(earlyUnits.map((u) => u.id));
  const targetIds = new Set(targets.map((u) => u.id));
  const added = board.filter((u) => !earlyIds.has(u.id) && !targetIds.has(u.id)).sort(byCost);
  if (added.length > 0) {
    middle.push({ text: `As you level up, add ${names(added)}.`, facts: unitFacts(added) });
  }
  const leaving = earlyUnits.filter((u) => !boardIds.has(u.id));
  if (leaving.length > 0) {
    middle.push({
      text: `${names(leaving)} ${leaving.length > 1 ? "are" : "is"} not on the full board, so replace ${leaving.length > 1 ? "them" : "it"} as these units arrive.`,
      facts: [...unitFacts(leaving), { kind: "leaves", ids: leaving.map((u) => u.id) }],
    });
  }
  const keepBuying = threeStars.filter((u) => !threeStarsSaid.has(u.id));
  if (keepBuying.length > 0) {
    // The copies number is said once per card.
    const copies = planFacts.some((f) => f.kind === "copies") ? null : input.copiesForThreeStar;
    middle.push({
      text: `If you see more copies of ${names(keepBuying)}, keep buying them: this board wants ${keepBuying.length > 1 ? "them" : "it"} at 3 stars${
        copies ? `, which takes ${copies} copies` : ""
      }.`,
      facts: [
        ...unitFacts(keepBuying),
        ...keepBuying.map((u): TipFact => ({ kind: "three-star", id: u.id })),
        ...(copies ? [{ kind: "copies", copies } as TipFact] : []),
      ],
    });
  }
  if (middle.length > 0) steps.push({ label: "Middle", sentences: middle });

  // Late: the level the full board needs, what changes the count, the traits it reaches, swaps, extra units.
  const late: TipSentence[] = [];
  const big = board.filter((u) => (u.slots ?? 1) > 1 || Object.keys(u.bonus ?? {}).length > 0);
  for (const u of big) {
    const bonus = Object.entries(u.bonus ?? {}).flatMap(([id, n]) => {
      const t = input.traits.find((x) => x.id === id);
      return t ? [`adds ${n} to ${t.name}`] : [];
    });
    const parts = [...((u.slots ?? 1) > 1 ? [`takes up ${u.slots} spaces`] : []), ...bonus];
    const wide = (u.slots ?? 1) > 1;
    late.push({
      text: `${u.name} ${listWords(parts)}${wide ? `, so these ${board.length} units need level ${spaces}` : ""}.`,
      facts: [{ kind: "unit", id: u.id }, { kind: "slots", id: u.id, slots: u.slots ?? 1 }, ...(wide ? [{ kind: "level", level: spaces, is: "board" } as TipFact] : [])],
    });
  }
  const said = new Set(earlyTraits.map((t) => `${t.trait.id}:${t.reaches}`));
  const boardTraits = namedTraits(board, input.traits)
    .filter((t) => !said.has(`${t.trait.id}:${t.reaches}`))
    .slice(0, LATE_TRAITS);
  const traitFacts = boardTraits.map((t): TipFact => ({ kind: "trait", id: t.trait.id, reaches: t.reaches, over: "board" }));
  const levelSaid = levelsSaid.has(spaces) || big.some((u) => (u.slots ?? 1) > 1);
  if (!levelSaid) {
    const styleLevel = input.style?.kind === "fast-level" ? input.style.level : undefined;
    const beyond = styleLevel !== undefined && spaces > styleLevel;
    late.push({
      text: `The full board has ${spaces} units, so ${beyond ? `after level ${styleLevel} keep levelling up to ${spaces}` : `you need level ${spaces}`}.`,
      // The style level is only referred back to here (Plan states it), so it is not a new fact.
      facts: [{ kind: "level", level: spaces, is: "board" }],
    });
  }
  if (boardTraits.length > 0) {
    late.push({ text: `Once the board is full, ${stepWords(boardTraits)}.`, facts: traitFacts });
  }
  // A count that includes an emblem in the picture: say so, and the step without it.
  for (const t of boardTraits) {
    const holders = board.filter((u) => u.emblemTraitIds?.includes(t.trait.id));
    if (holders.length === 0) continue;
    const without = reachedAt(
      t.trait.breakpoints,
      traitCounts(board.map((u) => (holders.includes(u) ? { ...u, traitIds: u.traitIds.filter((id) => id !== t.trait.id) } : u))).get(t.trait.id) ?? 0,
    );
    late.push({
      text: `That ${t.trait.name} count includes the emblem in the picture; without one, ${t.trait.name} ${without > 0 ? `stops at its ${without}-unit step` : "is not switched on"}.`,
      facts: [{ kind: "emblem", traitId: t.trait.id, with: t.reaches, without }],
    });
  }
  const swaps = input.upgrades.flatMap((u) => ("replaces" in u ? [u] : []));
  const wanted = swaps.filter((s) => searched.has(s.replaces.id));
  const plain = swaps.filter((s) => !searched.has(s.replaces.id));
  for (const s of wanted) {
    late.push({
      text: `If you don't find ${s.replaces.name}, ${s.unit.name} can take ${s.replaces.name}'s place.`,
      facts: [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id, ifMissing: true }],
    });
  }
  if (plain.length > 0) {
    late.push({
      text: `${listWords(plain.map((s) => `${s.unit.name} can take ${s.replaces.name}'s place`))}.`,
      facts: plain.flatMap((s) => [...unitFacts([s.replaces, s.unit]), { kind: "swap", in: s.unit.id, out: s.replaces.id } as TipFact]),
    });
  }
  const extras = input.upgrades.flatMap((u) => ("atLevel" in u && u.atLevel > spaces ? [u] : []));
  for (const level of [...new Set(extras.map((e) => e.atLevel))].sort((a, b) => a - b)) {
    const units = extras.filter((e) => e.atLevel === level).map((e) => e.unit);
    late.push({
      text: `At level ${level} you have room for one more unit, and ${names(units)} ${units.length > 1 ? "are good picks" : "is a good pick"}.`,
      facts: [{ kind: "level", level, is: "extra" }, ...unitFacts(units)],
    });
  }
  if (late.length > 0) steps.push({ label: "Late", sentences: late });

  return steps
    .filter((s) => s.sentences.length > 0)
    .map((s) => ({ ...s, text: s.sentences.map((x) => x.text).join(" ") }));
}

/** The source's augment kinds in the words the augments lesson uses. */
const AUGMENT_WORDS: Record<string, string> = { ECON: "economy", COMBAT: "combat", ITEMS: "item", EMBLEM: "emblem" };

export function augmentWords(kinds: string[]): string[] {
  return [...new Set(kinds.flatMap((k) => (AUGMENT_WORDS[k] ? [AUGMENT_WORDS[k]] : [])))];
}

/** The fact lines under the steps; each is left out when its facts are missing. */
export function factLines({ carousel, augmentKinds, leftOut = 0 }: { carousel: string[]; augmentKinds: string[]; leftOut?: number }): string[] {
  const lines: string[] = [];
  if (carousel.length > 0) {
    lines.push(`On the carousel, the round where everyone picks a unit carrying an item, look for ${listWords(carousel)}, in that order.`);
  }
  const words = augmentWords(augmentKinds);
  if (words.length > 0) lines.push(`Augment kinds that suit it: ${listWords(words)}.`);
  if (leftOut > 0) {
    lines.push(
      `The full board also has ${leftOut === 1 ? "1 piece" : `${leftOut} pieces`} you don't buy from the shop, so the picture leaves ${leftOut === 1 ? "it" : "them"} out.`,
    );
  }
  return lines;
}

/**
 * Checks a set of steps against the facts they were built from. Returns
 * every problem found (empty when all is well):
 * - nothing on the board went unread (`unread`: an emblem, slot or team
 *   size effect the tips could not count);
 * - each named unit is on the shown board, the early board or an upgrade,
 *   and its name appears in the sentence; every unit of the shown board is
 *   named somewhere, and so is every early unit that leaves it;
 * - each cost claim matches the unit's cost;
 * - each trait claim equals the breakpoint the early units or the board
 *   reach (counting extra slots, trait bonuses and emblems), and the trait's
 *   name appears in the sentence; every trait the early units switch on is
 *   named when there are few enough to fit one sentence;
 * - level claims: the style's level, the reroll level, the team spaces the
 *   board fills (not its unit count), or an upgrade level above that; a
 *   reroll board only says "level up" when the board needs more spaces than
 *   its reroll level; a unit taking more than one space is explained;
 * - the item holder is a unit the source marks as holding items;
 * - each swap goes the source's way (the outgoing unit is on the board, the
 *   incoming one is not), is written incoming-first, and a swap that removes
 *   a unit the Plan sends the player looking for is written as a fallback;
 * - an emblem claim matches the counts with and without it;
 * - 3-star claims match units that are 3-star on the board, and every
 *   3-star unit is mentioned somewhere;
 * - shop odds and copies match the set's odds and the rules;
 * - no sentence and no fact is stated twice on one card;
 * - no item words, no rank talk, no unsupported timing, no sentence over 30 words.
 */
export function checkTips(input: TipInput, steps: PlayStep[]): string[] {
  const problems: string[] = [];
  for (const what of input.unread ?? []) problems.push(`could not read ${what}; the level or trait counts may be wrong`);
  const all = [...input.board, ...input.early, ...input.upgrades.flatMap((u) => ("replaces" in u ? [u.unit, u.replaces] : [u.unit]))];
  const unit = (id: string) => all.find((u) => u.id === id);
  const board = uniqueUnits(input.board);
  const boardIds = new Set(board.map((u) => u.id));
  const spaces = spacesOf(board);
  const carry = board.find((u) => u.id === input.carryId);
  const planFacts = steps.filter((s) => s.label === "Plan").flatMap((s) => s.sentences.flatMap((x) => x.facts));
  const searched = new Set([
    ...(carry ? rollTargets(input, carry).map((u) => u.id) : []),
    ...planFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])),
  ]);
  const seenText = new Set<string>();
  const seenFacts = new Set<string>();
  const named = new Set<string>();

  for (const step of steps) {
    for (const s of step.sentences) {
      if (seenText.has(s.text)) problems.push(`${step.label}: repeated sentence "${s.text}"`);
      seenText.add(s.text);
      const words = s.text.split(/\s+/).filter(Boolean).length;
      if (words > 30) problems.push(`${step.label}: ${words} words in "${s.text}"`);
      if (/\b(put|equip|slam)\b|\brank|\bmmr\b|\belo\b|\bclimb|\blater on\b|\bstart the game with\b|!/i.test(s.text)) problems.push(`${step.label}: banned wording in "${s.text}"`);
      const hasSlots = s.facts.some((f) => f.kind === "slots");

      for (const f of s.facts) {
        if (f.kind === "unit") {
          const u = unit(f.id);
          named.add(f.id);
          if (!u) problems.push(`${step.label}: names ${f.id}, which is not on the board, the early board or an upgrade`);
          else if (!s.text.includes(u.name)) problems.push(`${step.label}: ${u.name} is claimed but not written`);
          continue;
        }
        if (f.kind === "cost") {
          if (unit(f.id)?.cost !== f.cost) problems.push(`${step.label}: ${f.id} does not cost ${f.cost}`);
          continue;
        }
        if (f.kind === "trait") {
          const t = input.traits.find((x) => x.id === f.id);
          const group = f.over === "early" ? uniqueUnits(input.early) : board;
          const reaches = t ? reachedAt(t.breakpoints, traitCounts(group).get(f.id) ?? 0) : -1;
          if (!t || reaches !== f.reaches) problems.push(`${step.label}: ${f.id} reaches ${reaches}, not ${f.reaches}`);
          else if (!s.text.includes(t.name)) problems.push(`${step.label}: ${t.name} is claimed but not written`);
          else if (f.over === "board" && !s.text.includes(`${f.reaches}-unit step`)) problems.push(`${step.label}: ${t.name}'s step ${f.reaches} is claimed but not written`);
          if (t && (t.members <= 1 || (t.breakpoints[0] ?? 0) < 2)) problems.push(`${step.label}: ${t.name} is a one-unit trait`);
        }
        if (f.kind === "level") {
          const ok =
            (f.is === "style" && f.level === input.style?.level) ||
            (f.is === "roll" && f.level === input.rollLevel) ||
            (f.is === "board" && f.level === spaces) ||
            (f.is === "extra" && f.level > spaces && input.upgrades.some((u) => "atLevel" in u && u.atLevel === f.level));
          if (!ok) problems.push(`${step.label}: level ${f.level} (${f.is}) does not match the data`);
          if (!new RegExp(`level ${f.level}\\b|levelling up to ${f.level}\\b|level up to ${f.level}\\b`).test(s.text)) problems.push(`${step.label}: level ${f.level} is claimed but not written`);
        }
        if (f.kind === "slots") {
          const u = board.find((x) => x.id === f.id);
          if (!u || (u.slots ?? 1) !== f.slots) problems.push(`${step.label}: ${f.id} does not take ${f.slots} spaces`);
          else if ((u.slots ?? 1) > 1 && !s.text.includes(`${u.slots} spaces`)) problems.push(`${step.label}: ${u.name}'s ${u.slots} spaces are claimed but not written`);
        }
        if (f.kind === "holds" && !input.early.some((u) => u.id === f.id && u.holdsItems)) problems.push(`${step.label}: the source does not mark ${f.id} as holding items`);
        if (f.kind === "leaves") {
          const expected = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id)).map((u) => u.id);
          if (JSON.stringify([...f.ids].sort()) !== JSON.stringify([...expected].sort())) problems.push(`${step.label}: leaving units ${f.ids.join(", ")} are not the early units missing from the board`);
        }
        if (f.kind === "swap") {
          const source = input.upgrades.some((u) => "replaces" in u && u.unit.id === f.in && u.replaces.id === f.out);
          const inName = unit(f.in)?.name;
          const outName = unit(f.out)?.name;
          if (!source) problems.push(`${step.label}: the source has no swap of ${f.out} for ${f.in}`);
          if (!boardIds.has(f.out)) problems.push(`${step.label}: swapped-out ${f.out} is not on the board`);
          if (boardIds.has(f.in)) problems.push(`${step.label}: swapped-in ${f.in} is already on the board`);
          if (inName && outName && !s.text.includes(`${inName} can take ${outName}'s place`)) {
            problems.push(`${step.label}: the swap of ${outName} for ${inName} is not written incoming-first`);
          }
          if (searched.has(f.out) && !(f.ifMissing && outName && s.text.includes(`If you don't find ${outName}`))) {
            problems.push(`${step.label}: swaps out ${outName ?? f.out}, which the Plan sends the player looking for, without saying it is a fallback`);
          }
        }
        if (f.kind === "emblem") {
          const t = input.traits.find((x) => x.id === f.traitId);
          const holders = board.filter((u) => u.emblemTraitIds?.includes(f.traitId));
          const plainBoard = board.map((u) => (holders.includes(u) ? { ...u, traitIds: u.traitIds.filter((id) => id !== f.traitId) } : u));
          const withIt = t ? reachedAt(t.breakpoints, traitCounts(board).get(f.traitId) ?? 0) : -1;
          const without = t ? reachedAt(t.breakpoints, traitCounts(plainBoard).get(f.traitId) ?? 0) : -1;
          if (holders.length === 0 || withIt !== f.with || without !== f.without) problems.push(`${step.label}: the emblem claim for ${f.traitId} does not match the board`);
        }
        if (f.kind === "three-star" && (board.find((u) => u.id === f.id)?.stars ?? 0) < 3) problems.push(`${step.label}: ${f.id} is not 3-star on the board`);
        if (f.kind === "odds" && per100(input.shopOdds, f.level, f.cost) !== f.per100) problems.push(`${step.label}: odds for ${f.cost}-cost at level ${f.level} are not ${f.per100}`);
        if (f.kind === "odds" && f.best && bestLevelFor(input.shopOdds, f.cost) !== f.level) problems.push(`${step.label}: ${f.cost}-cost units do not show up most at level ${f.level}`);
        if (f.kind === "copies" && f.copies !== input.copiesForThreeStar) problems.push(`${step.label}: a 3-star does not take ${f.copies} copies`);
        if (f.kind === "gold" && f.gold !== input.maxInterestGold) problems.push(`${step.label}: ${f.gold} gold is not the interest cap`);
        // Naming a unit again (when to buy it, what it replaces) is fine; any other fact is said once.
        // A level said again to explain why a unit fills more than one space is fine too.
        if (f.kind === "level" && hasSlots) continue;
        const key = f.kind === "trait" ? `trait:${f.id}:${f.reaches}` : f.kind === "level" ? `${f.is === "extra" ? "extra" : "level"}:${f.level}` : JSON.stringify(f);
        if (seenFacts.has(key)) problems.push(`${step.label}: repeats ${key}`);
        seenFacts.add(key);
      }

      // A reroll board says "level up" only when the full board needs more spaces than its reroll level.
      if (step.label === "Plan" && input.style?.kind === "reroll" && /\blevel up\b/.test(s.text) && input.rollLevel !== null && spaces <= input.rollLevel) {
        problems.push(`Plan: says to level up, but ${spaces} spaces fit at reroll level ${input.rollLevel}`);
      }
    }
  }
  const allFacts = steps.flatMap((st) => st.sentences.flatMap((s) => s.facts));
  const starred = new Set(allFacts.flatMap((f) => (f.kind === "three-star" ? [f.id] : [])));
  for (const u of board.filter((x) => x.stars >= 3)) if (!starred.has(u.id)) problems.push(`3-star ${u.name} is never mentioned`);
  if (steps.length > 0) {
    for (const u of board) if (!named.has(u.id)) problems.push(`${u.name} is on the board but never named`);
    const leaving = uniqueUnits(input.early).filter((u) => !boardIds.has(u.id));
    if (leaving.length > 0 && !allFacts.some((f) => f.kind === "leaves")) problems.push(`early units ${leaving.map((u) => u.name).join(", ")} leave the board without a word`);
    const earlyOn = namedTraits(uniqueUnits(input.early), input.traits);
    const earlySaid = new Set(allFacts.flatMap((f) => (f.kind === "trait" && f.over === "early" ? [f.id] : [])));
    if (earlyOn.length <= TRAITS_PER_SENTENCE) for (const t of earlyOn) if (!earlySaid.has(t.trait.id)) problems.push(`the early units switch on ${t.trait.name}, but it is not named`);
    for (const u of board.filter((x) => (x.slots ?? 1) > 1)) if (!allFacts.some((f) => f.kind === "slots" && f.id === u.id)) problems.push(`${u.name} takes ${u.slots} spaces, but no step says so`);
    for (const u of board.filter((x) => (x.emblemTraitIds ?? []).length > 0)) {
      for (const id of u.emblemTraitIds!) {
        const counted = allFacts.some((f) => f.kind === "trait" && f.over === "board" && f.id === id);
        if (counted && !allFacts.some((f) => f.kind === "emblem" && f.traitId === id)) problems.push(`a ${id} count includes an emblem, but no step says so`);
      }
    }
  }
  return problems;
}
