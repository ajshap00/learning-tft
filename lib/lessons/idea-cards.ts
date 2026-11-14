import type { LessonSection } from "./types";

/** One entry in the card menu of a lesson's idea step: a numbered card, or the closing "New words" list. */
export type IdeaCardItem = { kind: "card"; number: number; heading: string } | { kind: "words"; heading: string };

/** The menu entries in reading order: every section as a numbered card, then "New words" when the lesson has any. */
export function ideaCardItems(sections: Pick<LessonSection, "heading">[], termCount = 0): IdeaCardItem[] {
  const cards: IdeaCardItem[] = sections.map((section, i) => ({ kind: "card", number: i + 1, heading: section.heading }));
  return termCount > 0 ? [...cards, { kind: "words", heading: "New words" }] : cards;
}

/** Moves through the menu by one, stopping at the first and last entries (no wrap-around). */
export function stepCard(index: number, delta: -1 | 1, count: number): number {
  return Math.min(Math.max(index + delta, 0), Math.max(count - 1, 0));
}

/** What the screen reader hears when a card opens: "Card 2 of 6: Rolling or levelling". */
export function cardStatus(items: IdeaCardItem[], index: number): string {
  const item = items[index];
  if (!item) return "";
  const cards = items.filter((entry) => entry.kind === "card").length;
  return item.kind === "words" ? "New words" : `Card ${item.number} of ${cards}: ${item.heading}`;
}

/** A card's text in two parts: the body, and its last sentence as the takeaway (the card's point), when it has more than one. */
export function cardParts(lines: readonly string[]): { body: string; takeaway: string | null } {
  return lines.length > 1 ? { body: lines.slice(0, -1).join(" "), takeaway: lines[lines.length - 1] } : { body: lines.join(" "), takeaway: null };
}

/** A run of card text: plain words, or one of the lesson's new words (`term` names which). */
export type TermRun = { text: string; term?: string };

/**
 * Splits a card's text so the lesson's new words can be picked out (the reading card underlines them in the
 * New words colour). Each term is marked once, at its first appearance, as a whole word with an optional plural
 * ("unit" also marks "units"); longer terms win over shorter ones inside them ("main tank" before "tank"). The
 * words themselves never change.
 */
export function markTerms(text: string, terms: readonly string[]): TermRun[] {
  const wanted = [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (wanted.length === 0) return [{ text }];
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\b(${wanted.map(escape).join("|")})(?:s|es)?\\b`, "gi");
  const runs: TermRun[] = [];
  const used = new Set<string>();
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    const term = wanted.find((t) => t.toLowerCase() === match[1].toLowerCase());
    if (!term || used.has(term) || match.index === undefined) continue;
    used.add(term);
    if (match.index > at) runs.push({ text: text.slice(at, match.index) });
    runs.push({ text: match[0], term });
    at = match.index + match[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at) });
  return runs;
}
