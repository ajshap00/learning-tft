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

/** The line that opens the idea step: how to move through the cards, then the picture. */
export function ideaStepHint(cardCount: number): string {
  if (cardCount <= 1) return "Read the card, then play with the picture.";
  return `Pick a card, or press Next card to read all ${cardCount} in order. Then play with the picture.`;
}
