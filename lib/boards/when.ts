/**
 * The "Play it when / Skip it when" box on a recommended board (owner,
 * 2026-11-16): two short, plain lines a section by default (three at most),
 * true for this board, each built from the board's facts:
 *
 * - plan: fast 8, fast 9 or a reroll at level N (`fastLevelOf`, so the line
 *   agrees with the card's Plan line; `rollLevelOf` for a reroll);
 * - the carry's item type, AP, attack damage or tank items (`carryDamage`):
 *   from its role and the components its shown items are built from, said
 *   only when the two agree clearly;
 * - the opener: the damage type of the early unit that holds items
 *   (`openerDamage`); a line only when it matches the carry's item type;
 * - contest: `contestFact`, said when one other player is enough to hurt
 *   (a 3-star target: docs/rules/spending.md rule 3b); a 2-star target's
 *   two-rival line only fills a skip list that would otherwise have one line;
 * - an emblem a source says the board needs (board-notes.json `emblemRequired`).
 *
 * Play: plan, then the emblem when required, then the opener (or, without
 * one, the carry's item type with component examples). Skip: health and gold
 * worded for the plan, then contest where it is real, then items that don't
 * fit (left out when the play list already names the item type, so the two
 * lists say different things). No rounds, gold amounts or copy counts in a
 * line: the card's "How to play it" carries those. Each line has a bold
 * condition (`lead`) and a short tail (`rest`). Pure: names come from the
 * context, never from code.
 */

import { BOARD_FIT } from "@/config/boards";
import type { RoleDamage, RoleJob } from "@/lib/sets/roles";
import type { StageKey } from "./notes";
import { fastLevelOf, splitTerms, term, wordCount, type TextPart, type TipInput, type TipUnit } from "./tips";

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
};

export type WhenKind = "plan" | "emblem" | "opener" | "items" | "health" | "contest" | "misfit";
export type WhenLine = { kind: WhenKind; text: string; lead: TextPart[]; rest: TextPart[] };
export type WhenBox = { play: WhenLine[]; skip: WhenLine[] };

/** Lines a section (default 2, at most 3) and words a line, unit names left out. */
export const WHEN_LIMITS = { lines: [1, 3], usual: 2, words: 15 } as const;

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

/** Up to two different components on the carry's side, most used first: the examples the item line names. */
export function carryParts(ctx: WhenContext, side: Damage): string[] {
  return [...new Set(sideParts(ctx, side).map((p) => p.name))].slice(0, 2);
}

/** The opener's damage type: the early item holder's, else the side most early non-tank units are on. */
export function openerDamage(ctx: WhenContext): "attack" | "magic" | null {
  const early = ctx.tipInput.early;
  const holders = early.filter((u) => u.holdsItems).map((u) => ctx.roleOf(u.id)?.damage);
  const pick = (list: (RoleDamage | undefined)[]): "attack" | "magic" | null => {
    const a = list.filter((d) => d === "attack").length;
    const m = list.filter((d) => d === "magic").length;
    return a > m ? "attack" : m > a ? "magic" : null;
  };
  if (holders.length > 0) return pick(holders);
  return pick(early.map((u) => ctx.roleOf(u.id)).flatMap((r) => (r && r.job !== "tank" ? [r.damage] : [])));
}

type Draft = { kind: WhenKind; lead: string; rest: string };

/** The box's lines, built from the board's facts. */
export function whenBox(ctx: WhenContext): WhenBox {
  const t = ctx.tipInput;
  const carry = t.board.find((u) => u.id === t.carryId) as TipUnit | undefined;
  const name = carry?.name ?? "the carry";
  const plan = planOf(ctx);
  const damage = carryDamage(ctx);
  const opener = openerDamage(ctx);
  const dmg = (d: Damage) => term(WHEN_TERMS[d], DAMAGE_WORDS[d]);

  const play: Draft[] = [];
  if (plan.kind === "fast" && plan.level >= 9) play.push({ kind: "plan", lead: `You can safely reach level ${plan.level}`, rest: " with gold left to spend." });
  else if (plan.kind === "fast") play.push({ kind: "plan", lead: `You can reach level ${plan.level}`, rest: ` with enough gold to roll for ${name}.` });
  else play.push({ kind: "plan", lead: `You find early copies of ${name}`, rest: plan.level ? ` and can roll at level ${plan.level}.` : " and can roll for them." });
  for (const id of ctx.emblemRequired) {
    const emblem = ctx.item(id);
    if (emblem) play.push({ kind: "emblem", lead: `You have ${article(emblem.name)}`, rest: "." });
  }
  // The opener line needs an opener of the carry's own damage type, which its items must show clearly too.
  if (opener && opener === damage) play.push({ kind: "opener", lead: `You have a strong ${dmg(opener)} ${term(WHEN_TERMS.opener, "opener")}`, rest: " that turns into this board easily." });
  else if (damage) {
    const parts = carryParts(ctx, damage);
    play.push({ kind: "items", lead: `Your early items are ${dmg(damage)} items`, rest: parts.length > 0 ? ` (${parts.join(", ")}).` : "." });
  }

  const skip: Draft[] = [];
  if (plan.kind === "fast" && plan.level >= 9) skip.push({ kind: "health", lead: "Your health or gold is too low", rest: ` to push for level ${plan.level}.` });
  else if (plan.kind === "fast") skip.push({ kind: "health", lead: "Your health or gold is too low", rest: ` to reach level ${plan.level} and roll.` });
  else skip.push({ kind: "health", lead: "Your health is too low", rest: ` to wait for ${name} copies.` });
  const rivals = contestFact(ctx, t.carryId)?.rivals;
  if (rivals === 1) skip.push({ kind: "contest", lead: `Another player is already going for ${name}`, rest: "." });
  if (damage && !play.some((l) => l.kind === "items")) {
    const misfit = damage === "tank" ? "damage items, not tank items" : `${dmg(damage === "attack" ? "magic" : "attack")} items, not ${DAMAGE_WORDS[damage]}`;
    skip.push({ kind: "misfit", lead: "Your items don't fit", rest: ` (you have ${misfit}).` });
  }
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
 * Problems in a board's box: line counts, the word budget, no rounds, gold
 * amounts or copy counts, no commit or pivot lines, and item lines that name
 * the carry's own damage type.
 */
export function checkWhen(ctx: WhenContext, box: WhenBox): string[] {
  const problems: string[] = [];
  const keys = Object.keys(box).sort().join();
  if (keys !== "play,skip") problems.push(`box sections are ${keys}, not play and skip`);
  const names = [...ctx.tipInput.board, ...ctx.tipInput.early].map((u) => u.name);
  const damage = carryDamage(ctx);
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
      if (l.kind === "opener" && (!damage || damage === "tank" || !l.text.includes(`strong ${DAMAGE_WORDS[damage]} opener`) || openerDamage(ctx) !== damage)) problems.push(`${at}: the opener is not the carry's damage type`);
      if (l.kind === "items" && (!damage || !l.text.includes(`are ${DAMAGE_WORDS[damage]} items`))) problems.push(`${at}: not the carry's damage type`);
      if (l.kind === "misfit" && (!damage || !l.text.endsWith(damage === "tank" ? "not tank items)." : `not ${DAMAGE_WORDS[damage]}).`))) problems.push(`${at}: not the carry's damage type`);
    }
  }
  const play = new Set(box.play.map((l) => l.kind));
  if (box.play[0]?.kind !== "plan") problems.push("play: the plan line comes first");
  if (box.skip[0]?.kind !== "health") problems.push("skip: the health line comes first");
  if (play.has("items") && box.skip.some((l) => l.kind === "misfit")) problems.push("play and skip both say the item type");
  return problems;
}
