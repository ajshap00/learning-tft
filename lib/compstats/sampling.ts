import { createHash } from "node:crypto";
import type { RiotLadderEntryDto } from "@/lib/riot/types";

/**
 * Which players a collector run asks for match IDs (milestone 4b). Pure.
 *
 * Stratified: tiers take turns (by weight), so Emerald's tens of thousands
 * of players never swamp Challenger's 250. Within a tier the order is a
 * shuffle seeded by the day, so each day walks the ladder in a new order and
 * a run continues where the day's last run stopped. Cursors are positions in
 * that order, never player IDs; the ladder itself is held in memory only.
 */

export const SAMPLE_TIERS = ["CHALLENGER", "GRANDMASTER", "MASTER", "DIAMOND", "EMERALD"] as const;
export type SampleTierName = (typeof SAMPLE_TIERS)[number];

/** Where each tier's walk stands; kept in SampleRun.summary between runs. */
export type SamplingCursors = {
  /** Day the shuffle is seeded by (YYYY-MM-DD, UTC). A new day starts from 0. */
  seed: string;
  /** Players already asked, per tier, in the seeded order. */
  offsets: Partial<Record<SampleTierName, number>>;
  /** Next entries page per tier and division, for the paged tiers. */
  pages: Record<string, number>;
};

export function emptyCursors(seed: string): SamplingCursors {
  return { seed, offsets: {}, pages: {} };
}

/** Cursors to start from today: the saved ones if from today, else fresh offsets (pages carry on). */
export function cursorsForDay(saved: SamplingCursors | null, today: string): SamplingCursors {
  if (!saved) return emptyCursors(today);
  if (saved.seed !== today) return { seed: today, offsets: {}, pages: { ...saved.pages } };
  return { seed: saved.seed, offsets: { ...saved.offsets }, pages: { ...saved.pages } };
}

export function dayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function shuffleKey(seed: string, puuid: string): string {
  return createHash("sha256").update(seed).update("\u0000").update(puuid).digest("hex");
}

/** The tier's players in the day's seeded order (duplicates removed). */
export function seededOrder(entries: RiotLadderEntryDto[], seed: string): RiotLadderEntryDto[] {
  const unique = new Map(entries.map((e) => [e.puuid, e]));
  return [...unique.values()]
    .map((entry) => ({ entry, key: shuffleKey(seed, entry.puuid) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ entry }) => entry);
}

export type PickedPlayer = { tier: SampleTierName; entry: RiotLadderEntryDto };

/**
 * Players to ask, tiers taking turns by weight (a weight of 2 gets two turns
 * per round). Moves `cursors.offsets` forward as players are taken. A tier
 * that runs out drops out of the rotation.
 */
export function* pickPlayers(
  ladder: Partial<Record<SampleTierName, RiotLadderEntryDto[]>>,
  cursors: SamplingCursors,
  weights: Partial<Record<SampleTierName, number>> = {},
): Generator<PickedPlayer> {
  const orders = new Map<SampleTierName, RiotLadderEntryDto[]>();
  for (const tier of SAMPLE_TIERS) {
    const entries = ladder[tier];
    if (entries?.length) orders.set(tier, seededOrder(entries, cursors.seed));
  }
  const rotation = SAMPLE_TIERS.flatMap((tier) => Array.from({ length: Math.max(0, Math.round(weights[tier] ?? 1)) }, () => tier));
  for (;;) {
    let gaveOne = false;
    for (const tier of rotation) {
      const order = orders.get(tier);
      if (!order) continue;
      const offset = cursors.offsets[tier] ?? 0;
      if (offset >= order.length) continue;
      cursors.offsets[tier] = offset + 1;
      gaveOne = true;
      yield { tier, entry: order[offset] };
    }
    if (!gaveOne) return;
  }
}
