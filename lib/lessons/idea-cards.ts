import type { LessonSection } from "./types";

/**
 * One card of a lesson's idea step, in reading order. The lesson's new words are not a card of their own: each is
 * explained where it first appears (a toggle-tip on the underlined word) and listed under the last card.
 */
export type IdeaCardItem = { number: number; heading: string };

/** The cards in reading order: every section as a numbered card. */
export function ideaCardItems(sections: Pick<LessonSection, "heading">[]): IdeaCardItem[] {
  return sections.map((section, i) => ({ number: i + 1, heading: section.heading }));
}

/** Moves through the cards by one, stopping at the first and last (no wrap-around). */
export function stepCard(index: number, delta: -1 | 1, count: number): number {
  return Math.min(Math.max(index + delta, 0), Math.max(count - 1, 0));
}

/** What the screen reader hears when a card opens: "Card 2 of 6: Rolling or leveling". */
export function cardStatus(items: IdeaCardItem[], index: number): string {
  const item = items[index];
  return item ? `Card ${item.number} of ${items.length}: ${item.heading}` : "";
}

/** A card's text in two parts: the body, and its last sentence as the takeaway (the card's point), when it has more than one. */
export function cardParts(lines: readonly string[]): { body: string; takeaway: string | null } {
  return lines.length > 1 ? { body: lines.slice(0, -1).join(" "), takeaway: lines[lines.length - 1] } : { body: lines.join(" "), takeaway: null };
}

/** A run of card text: plain words, or one of the lesson's new words (`term` names which). */
export type TermRun = { text: string; term?: string };

/**
 * Splits a card's text so the lesson's new words can be picked out (the reading card underlines them in sky
 * and each opens its meaning). Each term is marked once, at its first appearance, as a whole word with an optional plural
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
