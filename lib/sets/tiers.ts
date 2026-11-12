/**
 * A trait's tier: the colour the game gives its badge at a unit count.
 * Each breakpoint's tier is saved by the fetch script from the game files
 * (scripts/lib/trait-tiers.mjs explains the numbers and how they were checked
 * against Riot's match data). Pure, so the browser and tests can use it.
 */

export type ActiveTier = "bronze" | "silver" | "gold" | "prismatic" | "unique";
export type TraitTier = "inactive" | ActiveTier;

/** What `tierAt` needs: the breakpoints and, when downloaded, one tier per breakpoint. */
export type TieredTrait = { breakpoints: number[]; tiers?: ActiveTier[] };

/**
 * How the game ranks tiers when it orders a trait list (brightest first). It
 * is also Riot's `style` number on a match's traits: 0 none, 1 bronze,
 * 2 silver, 3 unique, 4 gold, 5 prismatic.
 */
export const TIER_RANK: Record<TraitTier, number> = { inactive: 0, bronze: 1, silver: 2, unique: 3, gold: 4, prismatic: 5 };

/** Tier names as spoken and written ("Riftbeast, 5 units, silver"). */
export const TIER_WORD: Record<TraitTier, string> = {
  inactive: "not active",
  bronze: "bronze",
  silver: "silver",
  gold: "gold",
  prismatic: "prismatic",
  // A one-unit trait is drawn and read out as gold, the way the game shows it.
  unique: "gold",
};

/** Used only for downloads made before tiers were saved: the usual order of steps. */
const USUAL_ORDER: ActiveTier[] = ["bronze", "silver", "gold", "prismatic"];

/** Each breakpoint's tier, in breakpoint order. */
export function stepTiers(trait: TieredTrait): ActiveTier[] {
  if (trait.tiers && trait.tiers.length === trait.breakpoints.length) return trait.tiers;
  if (trait.breakpoints.length === 1 && trait.breakpoints[0] === 1) return ["unique"];
  return trait.breakpoints.map((_, i) => USUAL_ORDER[Math.min(i, USUAL_ORDER.length - 1)]);
}

/** The tier of the highest breakpoint the count reaches; "inactive" below the first. */
export function tierAt(trait: TieredTrait, count: number): TraitTier {
  const tiers = stepTiers(trait);
  let tier: TraitTier = "inactive";
  trait.breakpoints.forEach((n, i) => {
    if (count >= n) tier = tiers[i];
  });
  return tier;
}

/** The tier Riot's match data reports for a trait (`style`), or inactive for numbers it does not use. */
export function tierFromRiotStyle(style: number): TraitTier {
  return (Object.entries(TIER_RANK).find(([, rank]) => rank === style)?.[0] as TraitTier | undefined) ?? "inactive";
}

/** The game's trait order: brightest tier first, then more units, then by name. */
export function byTier<T extends { tier: TraitTier; count: number; name: string }>(a: T, b: T): number {
  return TIER_RANK[b.tier] - TIER_RANK[a.tier] || b.count - a.count || a.name.localeCompare(b.name);
}
