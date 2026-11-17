/**
 * The homepage "Build your items" round (components/home/HeroItems), as saved
 * per patch in data/hero-rounds/<patch>.json. Ids only: names, pictures and
 * recipes come from the set data, so a new round is a data change.
 */

export type HeroTier = "great" | "good" | "weak" | "oops";

/** A unit on the round's board: its job (tanks stand in front, carries behind) and the items it already holds. */
export type HeroRoundUnit = {
  unit: string;
  job: "carry" | "tank";
  /** Held items; `clue` is one short tag shown under the board, kept to one line ("Evenshroud · lowers enemy armor"). */
  holds: { item: string; clue?: string }[];
};

/**
 * One graded way to finish the round. `place` names the item each unit gets;
 * `items` (instead of `place`) grades those items wherever they go.
 */
export type HeroBuild = {
  tier: HeroTier;
  place?: Record<string, string>;
  items?: string[];
  reason: string;
  /** A point waiting for the owner's decision. Not shown on the page. */
  todo?: string;
};

export type HeroRound = {
  id: string;
  title: string;
  units: HeroRoundUnit[];
  components: string[];
  /** A few words on what each item the components can make does, shown when it is made. */
  itemLines: Record<string, string>;
  builds: HeroBuild[];
};

export type HeroRoundsFile = {
  setNumber: number;
  patch: string;
  checkedOn?: string;
  rounds: HeroRound[];
};

/** A finished build: the item each unit got (unit id to item id). */
export type HeroPlacement = Record<string, string>;

/** Most items a unit holds in the game. */
export const MAX_HELD = 3;

/** The key for a pair of components, either order. */
export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** The build a finished placement earns: an exact `place` match first, then an `items` match. */
export function gradeBuild(round: Pick<HeroRound, "builds">, placement: HeroPlacement): HeroBuild | null {
  const given = Object.values(placement).sort().join("|");
  const exact = round.builds.find(
    (b) => b.place && Object.keys(b.place).length === Object.keys(placement).length && Object.entries(b.place).every(([u, i]) => placement[u] === i),
  );
  return exact ?? round.builds.find((b) => !b.place && b.items && [...b.items].sort().join("|") === given) ?? null;
}

/** The round's best build (its only "great" one). */
export const proBuild = (round: Pick<HeroRound, "builds">) => round.builds.find((b) => b.tier === "great" && b.place) ?? null;
