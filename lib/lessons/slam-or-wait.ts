import type { ItemView } from "@/lib/sets/catalog";
import { exampleDamage, type FightResult } from "./streaks";

/**
 * The slam-or-wait picture's logic: two item parts on the bench, one choice
 * (slam them now, or wait for a better part), then a few scripted rounds.
 * The slammed item helps from the first round; the waiting path loses health
 * until the wanted part arrives, then holds an item that suits the carry a
 * little better. Rounds and health are made-up example numbers, the same
 * every time. The items are a recommended board carry's: the waited-for item
 * is on its saved build, and the slammed item is a weaker one from its
 * recommended items (lower on that list) made with one of the same parts.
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

/**
 * From the carry's saved items (`saved`) and its recommended items, best
 * first (`recommended`): an item to wait for that is on the saved build, and
 * an item lower on the recommended list that shares one of its parts, to
 * slam now. Both made from two different pictured parts, the arriving part
 * different from the slammed item's other part. Null when no pair exists.
 */
export function slamFromCarry(saved: readonly ItemView[], recommended: readonly ItemView[], components: readonly ItemView[]): SlamExample | null {
  const part = (id: string) => components.find((c) => c.id === id && pictured(c));
  const twoParts = (r: ItemView) => pictured(r) && r.recipe !== null && r.recipe[0].id !== r.recipe[1].id && r.recipe.every((p) => part(p.id));
  const rank = (item: ItemView) => recommended.findIndex((r) => r.id === item.id);
  for (const waited of saved.filter(twoParts)) {
    for (const slammed of recommended.filter(twoParts)) {
      if (slammed.id === waited.id || rank(slammed) <= rank(waited)) continue;
      const waitedIds = waited.recipe!.map((p) => p.id);
      const slammedIds = slammed.recipe!.map((p) => p.id);
      const keepId = slammedIds.find((id) => waitedIds.includes(id));
      if (!keepId) continue;
      const otherId = slammedIds.find((id) => id !== keepId)!;
      const arrivingId = waitedIds.find((id) => id !== keepId)!;
      if (arrivingId === otherId) continue;
      return { parts: [part(keepId)!, part(otherId)!], slammed, arriving: part(arrivingId)!, waited };
    }
  }
  return null;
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
