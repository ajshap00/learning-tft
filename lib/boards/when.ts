/**
 * The "Play it when / Skip it when" box on a recommended board (owner,
 * 2026-11-16): two short, plain lines a section by default (three at most),
 * true for this board, each built from the board's facts:
 *
 * - plan: fast 8, fast 9 or a reroll at level N (`fastLevelOf`, so the line
 *   agrees with the card's Plan line; `rollLevelOf` for a reroll);
 * - the opener (`boardPath`, owner 2026-11-16): how the board is reached from
 *   an early board. A carry-path board names the carry's early copies (and a
 *   trait beside it), a trait-path board names its opener trait (with an
 *   opener of the carry's damage type as the fallback when the carry runs on
 *   items), an item-path board says any strong opener of the carry's damage
 *   type works (`carryDamage`: from its role and the components its shown
 *   items are built from, only when the two agree clearly). Final traits are
 *   never opener requirements unless early units carry them. Trait names
 *   link to their cheat-sheet entries;
 * - items that don't fit: the carry's two most needed components (`carryComponents`);
 * - contest: `contestFact`, said when one other player is enough to hurt
 *   (a 3-star target: docs/rules/spending.md rule 3b); a 2-star target's
 *   two-rival line only fills a skip list that would otherwise have one line;
 * - an emblem a source says the board needs (board-notes.json `emblemRequired`).
 *
 * Play: plan, then the emblem when required, then the opener. Skip: health
 * and gold worded for the plan, then contest where it is real, then items
 * that don't fit, named by the carry's two most needed components in the
 * site's short names ("Tears and Rods"). Each fact is said once across the
 * two lists. No rounds, gold amounts or copy counts in a
 * line: the card's "How to play it" carries those. Each line has a bold
 * condition (`lead`) and a short tail (`rest`). Pure: names come from the
 * context, never from code.
 */

import { BOARD_FIT } from "@/config/boards";
import { componentShortName, pluralShortName } from "@/lib/sets/catalog";
import type { RoleDamage, RoleJob } from "@/lib/sets/roles";
import type { StageKey } from "./notes";
import { fastLevelOf, splitTerms, term, traitCounts, wordCount, type TextPart, type TipInput, type TipUnit } from "./tips";

/** An item as the box needs it: its recipe, the stat keys it gives, and the damage type it leans to (lib/game/item-fit `itemDamageLean`). */
export type WhenItem = { id: string; name: string; component: boolean; parts: string[]; stats: string[]; lean: "attack" | "magic" | null };

/** What the box is built and checked from. */
export type WhenContext = {
  tipInput: TipInput;
  /** Item lookup (catalogue). */
  item(id: string): WhenItem | null;
  /** A unit's game role (damage type and job), or undefined when unknown. */
  roleOf(unitId: string): { damage: RoleDamage; job: RoleJob } | undefined;
  /** The items on the shown board and who holds them. */
  heldItems: { item: string; holder: string }[];
  /** Copies of each unit in the shared pool by cost, 1-cost first (data/rules.json poolCopiesCost1..5). */
  pool: number[];
  /** Copies that make a 2-star (data/rules.json copiesToUpgrade); a 3-star takes `tipInput.copiesForThreeStar`. */
  copiesToUpgrade: number | null;
  /** Emblems a source says this board needs (board-notes.json `emblemRequired`). */
  emblemRequired: string[];
  /** The trait the board is named after (its defining trait), when known. */
  definingTraitId?: string | null;
  /** Every unit in the set with a trait, once per name; absent in tests that don't need it. */
  traitMembers?(traitId: string): TraitMember[];
};

export type WhenKind = "plan" | "emblem" | "opener" | "health" | "contest" | "misfit";
export type WhenLine = { kind: WhenKind; text: string; lead: TextPart[]; rest: TextPart[] };
export type WhenBox = { play: WhenLine[]; skip: WhenLine[] };

/** Lines a section (default 2, at most 3) and words a line, unit names left out. */
export const WHEN_LIMITS = { lines: [1, 3], usual: 2, words: 15 } as const;

/** The glossary-style term that links a trait name to its cheat-sheet entry (lib/boards/detail resolves it). */
export const TRAIT_TERM_PREFIX = "trait:";
export const traitTerm = (id: string) => `${TRAIT_TERM_PREFIX}${id}`;

/** Glossary words the box may link (each at most once a card). */
export const WHEN_TERMS = { magic: "AP", attack: "AD", tank: "tank", opener: "opener" } as const;
/** How each item type reads in a line: AP, attack damage, or tank items for a tank carry. */
export const DAMAGE_WORDS = { magic: "AP", attack: "attack damage", tank: "tank" } as const;
type Damage = keyof typeof DAMAGE_WORDS;

/**
 * Component stat keys on each side (owner, 2026-11-16: ability power and mana for AP; attack damage and attack
 * speed for attack damage; crit serves both). A tank carry's side is defences.
 */
const SIDE_STATS: Record<Damage, string[]> = { magic: ["AP", "ManaRegen"], attack: ["AD", "AS"], tank: ["Armor", "MagicResist", "Health"] };

const article = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

/** The plan's steps in stage order. */
function planSteps(ctx: WhenContext) {
  const stages = ctx.tipInput.notes?.stages;
  return (["1-2", "3", "4", "5+"] as StageKey[]).flatMap((key) => stages?.[key] ?? []);
}

/** Star level the plan rolls for (or the board shows) for a unit. */
function targetStars(ctx: WhenContext, id: string): number {
  let best = 0;
  for (const step of planSteps(ctx)) {
    if (step.do === "roll") for (const t of step.for) if (t.unit === id) best = Math.max(best, t.stars);
    if (step.do === "key" && step.unit === id) best = Math.max(best, step.stars);
  }
  if ((ctx.tipInput.board.find((u) => u.id === id)?.stars ?? 0) >= 3) best = 3;
  return best;
}

/** Most rivals a contest may be judged on: seven opponents rarely put more than two on one unit. */
export const MAX_CONTEST_RIVALS = 2;

/**
 * How much contest a unit bears, from the shared pool: a 3-star target needs
 * `copiesForThreeStar` copies and one rival already makes it much harder
 * (docs/rules/spending.md rule 3b); a 2-star needs `copiesToUpgrade`, and
 * `rivals` is the fewest that leave no more than `BOARD_FIT.contestSpare` of
 * the pool spare. Null past `MAX_CONTEST_RIVALS`.
 */
export function contestFact(ctx: WhenContext, id: string): { stars: 2 | 3; need: number; pool: number; rivals: number } | null {
  const unit = ctx.tipInput.board.find((u) => u.id === id);
  const stars = targetStars(ctx, id) >= 3 ? 3 : 2;
  const need = stars === 3 ? ctx.tipInput.copiesForThreeStar : ctx.copiesToUpgrade;
  const pool = unit ? ctx.pool[unit.cost - 1] : undefined;
  if (!need || !pool || pool <= need) return null;
  if (stars === 3) return { stars, need, pool, rivals: 1 };
  let rivals = 1;
  while (pool - (rivals + 1) * need > BOARD_FIT.contestSpare * pool) rivals++;
  return rivals > MAX_CONTEST_RIVALS ? null : { stars, need, pool, rivals };
}

/** The level a reroll board rolls at: the plan's first roll, else the reroll tag or the style's level. */
export function rollLevelOf(ctx: WhenContext): number | null {
  const roll = planSteps(ctx).find((s) => s.do === "roll");
  const t = ctx.tipInput;
  return (roll?.do === "roll" ? roll.level : null) ?? t.rollLevel ?? t.style?.level ?? null;
}

/** The board's plan: fast to level 8 or 9 (as the Plan line says), or a reroll at a level. */
export function planOf(ctx: WhenContext): { kind: "fast"; level: number } | { kind: "reroll"; level: number | null } {
  const fast = fastLevelOf(ctx.tipInput);
  if (fast !== undefined) return { kind: "fast", level: fast };
  return { kind: "reroll", level: rollLevelOf(ctx) };
}

/** The unit the damage items go to: the carry, or the unit holding them for a tank carry. */
const itemsCarryOf = (t: TipInput) => t.itemsCarryId ?? t.carryId;

/** The finished items the items carry holds on the shown board. */
function carryItems(ctx: WhenContext): WhenItem[] {
  const id = itemsCarryOf(ctx.tipInput);
  return ctx.heldItems.flatMap((h) => {
    const item = h.holder === id ? ctx.item(h.item) : null;
    return item && !item.component && item.parts.length === 2 ? [item] : [];
  });
}

/** The components of the carry's items on one damage side, most used first. */
function sideParts(ctx: WhenContext, side: Damage): WhenItem[] {
  const counts = new Map<string, { item: WhenItem; n: number }>();
  for (const item of carryItems(ctx)) {
    for (const id of item.parts) {
      const part = ctx.item(id);
      if (!part || !part.stats.some((s) => SIDE_STATS[side].includes(s))) continue;
      const c = counts.get(id) ?? { item: part, n: 0 };
      c.n++;
      counts.set(id, c);
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).flatMap((c) => Array(c.n).fill(c.item));
}

/**
 * The carry's damage type, or null when the facts don't agree clearly: its
 * role says attack or magic, its items' components on that side outnumber the
 * other side at least two to one, and its finished items don't lean the other
 * way more often than this way.
 */
export function carryDamage(ctx: WhenContext): Damage | null {
  const role = ctx.roleOf(itemsCarryOf(ctx.tipInput));
  // A tank carry holding mostly defensive components wants tank items.
  if (role?.job === "tank") {
    const tank = sideParts(ctx, "tank").length;
    if (tank >= 2 && tank >= 2 * (sideParts(ctx, "attack").length + sideParts(ctx, "magic").length)) return "tank";
  }
  const damage = role?.damage;
  if (damage !== "attack" && damage !== "magic") return null;
  const other: Damage = damage === "attack" ? "magic" : "attack";
  const mine = sideParts(ctx, damage).length;
  if (mine < 2 || mine < 2 * sideParts(ctx, other).length) return null;
  const leans = carryItems(ctx).map((i) => i.lean);
  return leans.filter((l) => l === other).length > leans.filter((l) => l === damage).length ? null : damage;
}

/**
 * The components the carry's items are built from, most needed first (ties by the order its items list
 * them), as their short names: the misfit line names the first two. Parts without stats (special parts)
 * are left out, and so are purely defensive ones unless the carry is a tank carry: the line is about the
 * damage items the carry needs to do its job.
 */
export function carryComponents(ctx: WhenContext): string[] {
  const counts = new Map<string, { name: string; n: number; at: number }>();
  const tank = carryDamage(ctx) === "tank";
  for (const item of carryItems(ctx)) {
    for (const id of item.parts) {
      const part = ctx.item(id);
      if (!part || !part.component || part.stats.length === 0) continue;
      if (!tank && part.stats.every((st) => SIDE_STATS.tank.includes(st))) continue;
      const c = counts.get(id) ?? { name: componentShortName(part.name), n: 0, at: counts.size };
      c.n++;
      counts.set(id, c);
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.at - b.at).map((c) => c.name);
}

/** The units the plan plays early: the guide's early board and the units its Stages 1-2 steps play, once each. */
export function earlyUnits(ctx: WhenContext): TipUnit[] {
  const t = ctx.tipInput;
  const named = new Map((t.notes?.units ?? []).map((u) => [u.id, u]));
  const played = (t.notes?.stages?.["1-2"] ?? []).flatMap((s) => (s.do === "play" || s.do === "add" ? s.units : [])).flatMap((id) => (named.get(id) ? [named.get(id)!] : []));
  return [...new Map([...t.early, ...played].map((u) => [u.id, u as TipUnit])).values()];
}

/** The most a unit may cost to count as findable early: shops below level 6 offer mostly 1- and 2-cost units. */
export const EARLY_COST = 2;

/** How many more units leading in another trait needs to be named beside an early carry instead of the carry's own trait. */
export const CARRY_TRAIT_LEAD_MARGIN = 2;

/** A unit as the opener rule sees it: a set member of a trait. */
export type TraitMember = { id: string; name: string; cost: number };

/**
 * How the board is reached from an early opener (owner, 2026-11-16: recommend a board by the natural way from an
 * early board into the final one; final traits need not be on early):
 *
 * - "carry": finding the carry early matters: it costs `EARLY_COST` + 1 or less and the plan plays it early
 *   (one of its early units) or rolls it to 3 stars. A trait is named beside it when one qualifies: the carry's
 *   own trait, unless another has `CARRY_TRAIT_LEAD_MARGIN` or more units leading in than it;
 * - "trait": a specific opener trait leads into the board (`openerTraits`);
 * - "item": neither: any strong opener works when it holds the carry's items (named by damage type when known).
 *
 * `alternative`: a trait-path board whose carry sits outside the opener trait and is bought late (cost above
 * `EARLY_COST` + 1) runs on its items, so an opener of the carry's damage type with the right items can work too.
 */
export type BoardPath = {
  kind: "carry" | "trait" | "item";
  trait: { id: string; name: string; carryHasIt: boolean } | null;
  damage: "attack" | "magic" | null;
  alternative: boolean;
};

/** A trait the opener could name, with the facts that ranked it. */
export type OpenerTrait = { id: string; name: string; lead: number; share: number; final: number; score: number; carryHasIt: boolean };

const isTank = (ctx: WhenContext, id: string) => ctx.roleOf(id)?.job === "tank";

/** A unit's own traits, without those an emblem it holds gives. */
const ownTraits = (u: TipUnit) => u.traitIds.filter((id) => !(u.emblemTraitIds ?? []).includes(id));

/**
 * The units that can name an opener trait: the plan's early units (the carry among them when it is one), or, for a
 * board without a saved early board, the final board's units costing `EARLY_COST` or less. A trait none of them
 * carries is a final-only trait and is never named as an opener.
 */
export function earlyCarriers(ctx: WhenContext): TipUnit[] {
  const early = earlyUnits(ctx);
  return early.length > 0 ? early : ctx.tipInput.board.filter((u) => u.cost <= EARLY_COST);
}

/** Whether the carry is findable early: cheap enough, and played early or rolled to 3 stars. */
export function carryFoundEarly(ctx: WhenContext): boolean {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId);
  if (!carry || carry.cost > EARLY_COST + 1) return false;
  return earlyUnits(ctx).some((u) => u.id === carry.id) || targetStars(ctx, carry.id) >= 3;
}

/**
 * Traits an opener can be built on that lead into this board, best first. A trait qualifies when:
 * - it is switched on in the final board, its first step needs two or more units, and more than one unit carries it;
 * - the set lets you open with it: at least its first step's worth of units cost `EARLY_COST` or less;
 * - a unit leads from the early board into the final one through it (`lead`: early units that stay, or 1- and
 *   2-cost units of the final board, the carry left out), or two or more of the plan's early units share it
 *   (`share`, the carry left out);
 * - one of the `earlyCarriers` has it (never a trait only the final board carries);
 * - it matters in the final board: three or more units carry it there, or the leading units (with the carry, when it
 *   is found early) switch it on by themselves;
 * - a trait most of whose set members are tanks (a frontline trait) qualifies only in that last way: tanks alone don't
 *   win the early fights, so a frontline trait leads in only when the units that stay switch it on.
 * Ranked by twice `lead`, plus `share`, plus one for the board's defining trait and one when the carry has it;
 * ties by the count in the final board, then name.
 */
export function openerTraits(ctx: WhenContext): OpenerTrait[] {
  const t = ctx.tipInput;
  const board = traitCounts(t.board);
  const early = earlyUnits(ctx).filter((u) => u.id !== t.carryId);
  const finalIds = new Set(t.board.map((u) => u.id));
  const carry = t.board.find((u) => u.id === t.carryId);
  const carryEarly = carryFoundEarly(ctx);
  const out: OpenerTrait[] = [];
  for (const tr of t.traits) {
    const final = board.get(tr.id) ?? 0;
    const first = tr.breakpoints[0] ?? 0;
    if (tr.members <= 1 || first < 2 || final < first) continue;
    const members = ctx.traitMembers?.(tr.id);
    if (members && members.filter((m) => m.cost <= EARLY_COST).length < first) continue;
    const frontline = members ? members.filter((m) => isTank(ctx, m.id)).length * 2 > members.length : false;
    const leaders = new Set([
      ...early.filter((u) => finalIds.has(u.id) && u.traitIds.includes(tr.id)).map((u) => u.id),
      ...t.board.filter((u) => u.id !== t.carryId && u.cost <= EARLY_COST && u.traitIds.includes(tr.id)).map((u) => u.id),
    ]);
    const lead = leaders.size;
    const share = early.filter((u) => u.traitIds.includes(tr.id)).length;
    const carryHasIt = Boolean(carry && ownTraits(carry).includes(tr.id));
    if (lead < 1 && share < 2) continue;
    if (!earlyCarriers(ctx).some((u) => ownTraits(u).includes(tr.id))) continue;
    const switchesOn = lead + (carryEarly && carryHasIt ? 1 : 0) >= first;
    if (!switchesOn && (frontline || final < 3)) continue;
    const score = 2 * lead + share + (tr.id === ctx.definingTraitId ? 1 : 0) + (carryHasIt ? 1 : 0);
    out.push({ id: tr.id, name: tr.name, lead, share, final, score, carryHasIt });
  }
  return out.sort((a, b) => b.score - a.score || b.final - a.final || a.name.localeCompare(b.name));
}

/** The board's path from an opener: carry, trait or item (see `BoardPath`). */
export function boardPath(ctx: WhenContext): BoardPath {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId);
  const damageType = carryDamage(ctx);
  const damage = damageType === "attack" || damageType === "magic" ? damageType : null;
  const traits = openerTraits(ctx);
  if (carryFoundEarly(ctx)) {
    // The carry's own trait first (an opener in it keeps working once the carry joins), unless another trait has
    // clearly more units leading into the final board.
    const own = traits.find((x) => x.carryHasIt);
    const best = traits[0];
    const pick = own && best && best.lead - own.lead < CARRY_TRAIT_LEAD_MARGIN ? own : best;
    return { kind: "carry", trait: pick ? { id: pick.id, name: pick.name, carryHasIt: pick.carryHasIt } : null, damage, alternative: false };
  }
  const pick = traits[0];
  if (pick) {
    const alternative = !pick.carryHasIt && damage !== null && (carry?.cost ?? 0) > EARLY_COST + 1;
    return { kind: "trait", trait: { id: pick.id, name: pick.name, carryHasIt: pick.carryHasIt }, damage, alternative };
  }
  return { kind: "item", trait: null, damage, alternative: false };
}

/** The board's defining trait (the one in its name), when it is switched on in the final board. */
function definingTrait(ctx: WhenContext) {
  const t = ctx.tipInput;
  const tr = ctx.definingTraitId ? t.traits.find((x) => x.id === ctx.definingTraitId) : undefined;
  return tr && (traitCounts(t.board).get(tr.id) ?? 0) >= (tr.breakpoints[0] ?? 1) ? tr : undefined;
}

type Draft = { kind: WhenKind; lead: string; rest: string };

/** The play list's opener line, by the board's path. */
function openerLine(ctx: WhenContext, path: BoardPath, carryName: string): Draft {
  const openerWord = term(WHEN_TERMS.opener, "opener");
  const traitWord = (tr: { id: string; name: string }) => article(tr.name).replace(tr.name, term(traitTerm(tr.id), tr.name));
  const damageWord = (d: "attack" | "magic") => term(WHEN_TERMS[d], DAMAGE_WORDS[d]);
  if (path.kind === "carry") {
    if (path.trait?.carryHasIt) return { kind: "opener", lead: `Ideal: early ${carryName} copies or ${traitWord(path.trait)} ${openerWord}`, rest: "." };
    if (path.trait) return { kind: "opener", lead: `Ideal: early ${carryName} copies`, rest: ` with ${traitWord(path.trait)} ${openerWord} around them.` };
    return { kind: "opener", lead: `Ideal: early ${carryName} copies`, rest: path.damage ? ` holding ${damageWord(path.damage)} items from the start.` : " holding its items from the start." };
  }
  if (path.kind === "trait" && path.trait) {
    const lead = `Ideal: ${traitWord(path.trait)} ${openerWord}`;
    if (path.alternative && path.damage) return { kind: "opener", lead, rest: `; ${article(DAMAGE_WORDS[path.damage]).replace(DAMAGE_WORDS[path.damage], damageWord(path.damage))} opener with the right items can work.` };
    if (path.trait.carryHasIt) return { kind: "opener", lead, rest: `; ${carryName} shares that trait.` };
    return { kind: "opener", lead, rest: ": its units lead straight into this board." };
  }
  const lead = path.damage ? `Any strong ${damageWord(path.damage)} ${openerWord} works` : `Any strong ${openerWord} works`;
  const defining = definingTrait(ctx);
  return { kind: "opener", lead, rest: defining ? `; ${term(traitTerm(defining.id), defining.name)} units aren't needed early.` : "; the carry's items matter more than traits." };
}

/** The box's lines, built from the board's facts. */
export function whenBox(ctx: WhenContext): WhenBox {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId) as TipUnit | undefined;
  const name = carry?.name ?? "the carry";
  const plan = planOf(ctx);
  const path = boardPath(ctx);

  const play: Draft[] = [];
  if (plan.kind === "fast" && plan.level >= 9) play.push({ kind: "plan", lead: `You can safely reach level ${plan.level}`, rest: " with gold left to spend." });
  else if (plan.kind === "fast") play.push({ kind: "plan", lead: `You can reach level ${plan.level}`, rest: ` with enough gold to roll for ${name}.` });
  else play.push({ kind: "plan", lead: plan.level ? `You can stay at level ${plan.level}` : "You can stay at a low level", rest: ` and roll there for ${name}.` });
  for (const id of ctx.emblemRequired) {
    const emblem = ctx.item(id);
    if (emblem) play.push({ kind: "emblem", lead: `You have ${article(emblem.name)}`, rest: "." });
  }
  // A tank carry holding its own tank items has no opener line: its path is its copies and its tank items.
  if (path.kind !== "item" || path.damage || carryDamage(ctx) !== "tank") play.push(openerLine(ctx, path, name));

  const skip: Draft[] = [];
  if (plan.kind === "fast" && plan.level >= 9) skip.push({ kind: "health", lead: "Your health or gold is too low", rest: ` to push for level ${plan.level}.` });
  else if (plan.kind === "fast") skip.push({ kind: "health", lead: "Your health or gold is too low", rest: ` to reach level ${plan.level} and roll.` });
  else skip.push({ kind: "health", lead: "Your health is too low", rest: ` to wait for ${name} copies.` });
  const rivals = contestFact(ctx, t.carryId)?.rivals;
  if (rivals === 1) skip.push({ kind: "contest", lead: `Another player is already going for ${name}`, rest: "." });
  const parts = carryComponents(ctx).slice(0, 2).map(pluralShortName);
  if (parts.length > 0) skip.push({ kind: "misfit", lead: "Your items don't fit", rest: `: this board needs ${parts.join(" and ")} for its carry.` });
  // A carry whose star target bears two rivals (a 2-star 4- or 5-cost): said only when nothing else fills the list,
  // since one rival barely changes that search (docs/rules/spending.md rule 3b).
  if (rivals === 2 && skip.length < WHEN_LIMITS.usual) skip.push({ kind: "contest", lead: `Two other players are already going for ${name}`, rest: "." });

  // Each glossary word links once a card.
  const seen = new Set<string>();
  const line = (d: Draft): WhenLine => {
    const lead = splitTerms(d.lead, seen);
    const rest = splitTerms(d.rest, seen);
    return { kind: d.kind, text: lead.text + rest.text, lead: lead.parts ?? [lead.text], rest: rest.parts ?? [rest.text] };
  };
  // Two a section, three when a required emblem joins the play list.
  const playMax = play.some((l) => l.kind === "emblem") ? WHEN_LIMITS.lines[1] : WHEN_LIMITS.usual;
  return { play: play.slice(0, playMax).map(line), skip: skip.slice(0, WHEN_LIMITS.usual).map(line) };
}

/** Words in a line, the board's unit names left out. */
export function lineWords(text: string, unitNames: string[]): number {
  let rest = text;
  for (const n of [...unitNames].sort((a, b) => b.length - a.length)) rest = rest.split(n).join(" ");
  return wordCount(rest);
}

/**
 * Problems in an opener line: it says the board's path (the carry's copies on a carry-path board, the trait on a
 * trait-path board, "any strong opener" on an item-path board), and every trait it names as an opener is one an
 * early unit carries (`earlyCarriers`) and is switched on in the final board. An item-path line names no opener trait.
 */
export function openerProblems(ctx: WhenContext, path: BoardPath, text: string): string[] {
  const t = ctx.tipInput;
  const problems: string[] = [];
  const carry = t.board.find((u) => u.id === t.carryId);
  if (path.kind === "carry" && carry && !text.includes(`early ${carry.name} copies`)) problems.push("a carry-path line without the carry's early copies");
  if (path.kind === "item" && !text.startsWith("Any strong ")) problems.push("an item-path line that does not say any strong opener works");
  if (path.trait && !text.includes(` ${path.trait.name} opener`)) problems.push(`not the board's opener trait (${path.trait.name})`);
  const fielded = earlyCarriers(ctx);
  const board = traitCounts(t.board);
  for (const tr of t.traits) {
    if (!text.includes(` ${tr.name} opener`)) continue;
    if (path.kind === "item") problems.push(`an item-path line names ${tr.name} as the opener`);
    if (!fielded.some((u) => ownTraits(u).includes(tr.id))) problems.push(`${tr.name} is named as the opener but no early unit carries it`);
    if ((board.get(tr.id) ?? 0) < (tr.breakpoints[0] ?? Infinity)) problems.push(`${tr.name} is not switched on in the final board`);
  }
  return problems;
}

/**
 * Problems in a board's box: line counts, the word budget, no rounds, gold
 * amounts or copy counts, no commit or pivot lines, an opener line that
 * says the board's path (`openerProblems`), and a misfit line that names the
 * carry's most needed components.
 */
export function checkWhen(ctx: WhenContext, box: WhenBox): string[] {
  const problems: string[] = [];
  const keys = Object.keys(box).sort().join();
  if (keys !== "play,skip") problems.push(`box sections are ${keys}, not play and skip`);
  const names = [...ctx.tipInput.board, ...ctx.tipInput.early].map((u) => u.name);
  const path = boardPath(ctx);
  const parts = carryComponents(ctx).slice(0, 2).map(pluralShortName);
  for (const [list, lines] of [["play", box.play], ["skip", box.skip]] as const) {
    if (lines.length < WHEN_LIMITS.lines[0] || lines.length > WHEN_LIMITS.lines[1]) problems.push(`${list}: ${lines.length} lines`);
    const texts = lines.map((l) => l.text);
    if (new Set(texts).size !== texts.length) problems.push(`${list}: a line repeats`);
    for (const l of lines) {
      const at = `${list} "${l.text}"`;
      if (lineWords(l.text, names) > WHEN_LIMITS.words) problems.push(`${at}: over ${WHEN_LIMITS.words} words`);
      if (/\b\d+-\d+\b/.test(l.text)) problems.push(`${at}: names a round`);
      if (/interest cap|\d+ gold\b/i.test(l.text)) problems.push(`${at}: names a gold amount`);
      if (/\b\d+\s+(of\s+\d+\s+)?copies\b|\b(two|three|four)\s+[23]-stars\b/i.test(l.text)) problems.push(`${at}: counts copies`);
      if (/\b(commit|pivot)\b/i.test(l.text)) problems.push(`${at}: a commit or pivot line`);
      if (l.text !== [...l.lead, ...l.rest].map((p) => (typeof p === "string" ? p : p.text)).join("")) problems.push(`${at}: lead and rest differ from the text`);
      if (/\brank|\bmmr\b|\belo\b|\bclimb|hand-written|tier list|metatft|tactics\.tools|tft academy/i.test(l.text)) problems.push(`${at}: banned wording`);
      if (/[.?!]\s+\S/.test(l.text.replace(/\b[A-Z]\.[A-Z]\./g, ""))) problems.push(`${at}: more than one sentence`);
      if (/\b(no|without)\s+(a\s+)?[23]-star\b/i.test(l.text)) problems.push(`${at}: names a missing upgrade as the reason`);
      if (l.kind === "opener") problems.push(...openerProblems(ctx, path, l.text).map((p) => `${at}: ${p}`));
      if (l.kind === "misfit" && (parts.length === 0 || !l.text.endsWith(`needs ${parts.join(" and ")} for its carry.`))) problems.push(`${at}: not the carry's components`);
    }
  }
  if (box.play[0]?.kind !== "plan") problems.push("play: the plan line comes first");
  if (box.skip[0]?.kind !== "health") problems.push("skip: the health line comes first");
  const kinds = [...box.play, ...box.skip].map((l) => l.kind);
  if (new Set(kinds).size !== kinds.length && kinds.filter((k) => k === "contest").length < 2) problems.push("a fact is said twice across the lists");
  return problems;
}
