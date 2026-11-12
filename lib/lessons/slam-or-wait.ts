import type { ItemView } from "@/lib/sets/catalog";
import { exampleDamage, type FightResult } from "./streaks";

/**
 * The slam-or-wait picture's logic: two item parts on the bench, one choice
 * (slam them now, or wait for a better part), then a few scripted rounds.
 * The slammed item helps from the first round; the waiting path loses health
 * until the wanted part arrives, then holds an item that suits the carry a
 * little better. Rounds and health are made-up example numbers, the same
 * every time. Parts and items are picked from the set's recipes by data.
 */

export type SlamExample = {
  /** The two parts on the bench. */
  parts: [ItemView, ItemView];
  /** What the two parts make now. */
  slammed: ItemView;
  /** The part the waiting path hopes for. */
  arriving: ItemView;
  /** What the first part makes with the arriving part: the item the wait is for. */
  waited: ItemView;
};

export type Path = "slam" | "wait";

/** Rounds stepped through after the choice. */
export const ROUNDS = 5;
/** The wanted part arrives after this many rounds (the waiting path builds then). */
export const PART_ARRIVES_AFTER = 3;

/** Made-up results per path: the item on the unit wins fights, parts on the bench do not. */
const SCRIPT: Record<Path, FightResult[]> = {
  slam: ["win", "win", "loss", "win", "win"],
  wait: ["loss", "loss", "loss", "win", "win"],
};

const pictured = (i: ItemView) => Boolean(i.imageUrl);
const byName = (a: ItemView, b: ItemView) => a.name.localeCompare(b.name);

/**
 * Two parts that make an item now, and a third part that makes another item
 * with the first part. The waited-for item is offensive when the set allows
 * (it is for the carry). Null when the recipes allow no such pair.
 */
export function slamExample(components: readonly ItemView[], recipes: readonly ItemView[]): SlamExample | null {
  const part = (id: string) => components.find((c) => c.id === id && pictured(c));
  const twoParts = recipes
    .filter((r) => pictured(r) && r.recipe && r.recipe[0].id !== r.recipe[1].id && r.recipe.every((p) => part(p.id)))
    .sort(byName);
  let fallback: SlamExample | null = null;
  for (const slammed of twoParts) {
    const [a, b] = slammed.recipe!.map((p) => part(p.id)!) as [ItemView, ItemView];
    for (const [keep, other] of [[a, b], [b, a]] as const) {
      for (const waited of twoParts) {
        if (waited.id === slammed.id) continue;
        const ids = waited.recipe!.map((p) => p.id);
        if (!ids.includes(keep.id)) continue;
        const arrivingId = ids[0] === keep.id ? ids[1] : ids[0];
        if (arrivingId === other.id || arrivingId === keep.id) continue;
        const example = { parts: [keep, other] as [ItemView, ItemView], slammed, arriving: part(arrivingId)!, waited };
        if (waited.statKind === "offensive") return example;
        fallback ??= example;
      }
    }
  }
  return fallback;
}

export function resultsOf(path: Path): FightResult[] {
  return [...SCRIPT[path]];
}

/** Health after each round on this path (example numbers), from `start`. */
export function healthTrack(path: Path, start: number): number[] {
  let health = start;
  return SCRIPT[path].map((result, i) => {
    if (result === "loss") health -= exampleDamage(i + 1);
    return Math.max(0, health);
  });
}

/** Which item the unit holds in round `n` (1-based): none while the parts wait on the bench. */
export function itemInRound(path: Path, n: number): "slammed" | "waited" | null {
  if (path === "slam") return "slammed";
  return n > PART_ARRIVES_AFTER ? "waited" : null;
}

/** Fights won on a path in the first `played` rounds. */
export function winsOf(path: Path, played = ROUNDS): number {
  return SCRIPT[path].slice(0, played).filter((r) => r === "win").length;
}
