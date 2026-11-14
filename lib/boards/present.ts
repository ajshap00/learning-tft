import type { TextPart } from "./tips";

/**
 * Presentation helpers for a board's details (no wording changes: they only
 * decide which words are drawn louder).
 */

/**
 * A "When to play it" line split into its condition and what follows. Every
 * line reads "condition: consequence" ("You have a Recurve Bow: Draven's two
 * main items need it."), so the condition is what a player scans for and is
 * drawn bold. The split is at the first ": " inside a plain-text part, so
 * glossary links stay whole; the separator stays with the condition, and
 * `lead` plus `rest` rejoin to exactly the original words. A line with no
 * such separator gives null (drawn as one plain line).
 */
export function splitCondition(line: { text: string; parts?: TextPart[] }): { lead: TextPart[]; rest: TextPart[] } | null {
  const parts: TextPart[] = line.parts ?? [line.text];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (typeof part !== "string") continue;
    const at = part.indexOf(": ");
    if (at < 0) continue;
    const head = part.slice(0, at + 1);
    const tail = part.slice(at + 1);
    const lead = [...parts.slice(0, i), head];
    const rest = [tail, ...parts.slice(i + 1)].filter((p) => p !== "");
    if (rest.length === 0) return null;
    return { lead, rest };
  }
  return null;
}

/** The plain words of some parts, as one string. */
export const partsText = (parts: TextPart[]) => parts.map((p) => (typeof p === "string" ? p : p.text)).join("");

/**
 * A board's traits in the order its details show them: switched-on traits
 * first, and among them the traits with steps (the board's real synergies,
 * "Vanguard 4") before one-unit unique traits, which the game lists first by
 * their gold colour but which say little about how the board is built. The
 * saved order is kept within each group.
 */
export function traitsForDetails<T extends { active: boolean; breakpoints?: number[] }>(traits: T[]): T[] {
  const group = (t: T) => (t.active ? ((t.breakpoints?.length ?? 0) > 1 ? 0 : 1) : 2);
  return traits.map((t, i) => ({ t, i })).sort((a, b) => group(a.t) - group(b.t) || a.i - b.i).map(({ t }) => t);
}
