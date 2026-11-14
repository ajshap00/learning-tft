import type { StyleFacts } from "./tips";

/**
 * The Recommended boards page's play-style chips (each picks out its boards
 * in the Strong, Playable and Niche sections): boards by how they are played, in our
 * own words, from each board's saved guide style and reroll level (never
 * from board names): "Fast 8", "Fast 9", and reroll groups named by the
 * level you roll at and the carry's cost, like "Level 7 reroll (3-cost
 * carry)". The reroll level is the one meta-boards.json saves (a source's
 * tag, else the level guide's level for the carry's cost). Pure.
 */

export type StyleGroup = {
  /** Stable id for the address (`?style=`): "fast-8", "reroll-7-3", "slow-roll", "other". */
  id: string;
  /** What the page calls the group. */
  label: string;
  /** The label in two parts, for a tight bar: "Level 7 reroll" and "3-cost carry" (no note for "Fast 8"). */
  name: string;
  note?: string;
};

/** The group a board belongs to, from its guide style and its saved reroll level. */
export function styleGroup(style: StyleFacts | null | undefined, rollLevel: number | null | undefined): StyleGroup {
  const plain = (id: string, name: string): StyleGroup => ({ id, label: name, name });
  if (style?.kind === "fast-level" && style.level) return plain(`fast-${style.level}`, `Fast ${style.level}`);
  if (style?.kind === "reroll") {
    const name = rollLevel ? `Level ${rollLevel} reroll` : "Reroll";
    const id = ["reroll", rollLevel, style.carryCost].filter(Boolean).join("-");
    if (!style.carryCost) return plain(id, name);
    const note = `${style.carryCost}-cost carry`;
    return { id, label: `${name} (${note})`, name, note };
  }
  if (style?.kind === "slow-roll") return style.level ? plain(`slow-roll-${style.level}`, `Slow roll at level ${style.level}`) : plain("slow-roll", "Slow roll");
  return plain("other", "Other boards");
}
