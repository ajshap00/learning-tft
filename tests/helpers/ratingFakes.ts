import type {
  AreaFacts,
  GradeInput,
  GradeItem,
  GradeTrait,
  GradeUnit,
  ItemPenalties,
  LobbyBoard,
  PlayerBoard,
} from "@/lib/rating/types";

/** n finished items. */
export function finished(n: number): GradeItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `Finished_${i}`, isComponent: false }));
}

/** n finished items of one role kind ("offensive", "defensive"...), named Off_0 or Def_0 and so on. */
export function kindItems(n: number, kind: NonNullable<GradeItem["kind"]>): GradeItem[] {
  const prefix = kind === "offensive" ? "Off" : kind === "defensive" ? "Def" : kind === "random" ? "Random" : "Flex";
  return Array.from({ length: n }, (_, i) => ({ id: `${prefix}_${i}`, name: `${prefix} ${i}`, isComponent: false, kind }));
}

export const offensive = (n: number) => kindItems(n, "offensive");
export const defensive = (n: number) => kindItems(n, "defensive");

/** n unbuilt item components. */
export function components(n: number): GradeItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `X_Component_${i}`, isComponent: true }));
}

export function unit(cost: number, stars = 1, items: GradeItem[] = [], extra: Partial<GradeUnit> = {}): GradeUnit {
  return { characterId: `Unit_${cost}_${stars}`, cost, stars, items, ...extra };
}

/** n identical units. */
/** A unit by its id (for checks that name units). */
export function named(id: string, cost: number, stars = 1, items: GradeUnit["items"] = []): GradeUnit {
  return { characterId: id, cost, stars, items };
}

export function units(n: number, cost: number, stars = 1): GradeUnit[] {
  return Array.from({ length: n }, () => unit(cost, stars));
}

/** A trait with a given Riot style. Style 0 means units on the board, trait not switched on. */
export function trait(style: number, numUnits = 2): GradeTrait {
  return { name: `Trait_${style}_${numUnits}`, numUnits, style, tierCurrent: style === 0 ? 0 : 1 };
}

/** Riot last_round for the first round of a stage (stage 1 has 4 rounds, later stages 7). */
export function roundOfStage(stage: number, round = 1): number {
  return stage === 1 ? round : 4 + (stage - 2) * 7 + round;
}

export function player(overrides: Partial<PlayerBoard> = {}): PlayerBoard {
  return {
    placement: 4,
    level: 8,
    lastRound: roundOfStage(5, 3),
    goldLeft: 0,
    units: units(8, 3, 2),
    traits: [],
    ...overrides,
  };
}

/**
 * Seven other boards with placements filling the gaps around the player's.
 * Every top-4 board gets the given value made of 1-star units of `cost`.
 */
export function lobbyAround(
  me: PlayerBoard,
  topFourValues: number[] = [24, 24, 24, 24],
): LobbyBoard[] {
  const others: LobbyBoard[] = [];
  let next = 0;
  for (let placement = 1; placement <= 8; placement++) {
    if (placement === me.placement) continue;
    if (placement <= 4) {
      const value = topFourValues[next++ % topFourValues.length];
      // value made of 1-cost 1-star units; level kept low enough that it is never sparse.
      others.push({ placement, level: Math.min(value + 2, 10), units: units(value, 1) });
    } else {
      others.push({ placement, level: 6, units: units(5, 1) });
    }
  }
  return [me, ...others];
}

export function input(me: PlayerBoard, lobby?: LobbyBoard[]): GradeInput {
  return { player: me, lobby: lobby ?? lobbyAround(me) };
}

/** Items facts with nothing taken off: a main carry with 3 items, an itemized front line. Override any field. */
export function itemFacts(
  overrides: Omit<Partial<AreaFacts["items"]>, "penalties"> & { penalties?: Partial<ItemPenalties> } = {},
): AreaFacts["items"] {
  return {
    looseComponents: 0,
    looseOn: [],
    unitsWithFinishedItems: 2,
    finishedItems: 6,
    top4MedianFinishedItems: 6,
    carry: { name: "Jinx", cost: 4, stars: 2 },
    carryItems: 3,
    hasFullCarry: true,
    carryRuleApplies: true,
    wrongDamage: null,
    frontLineDefensive: 3,
    hasFrontLine: true,
    tank: { name: "Vi", cost: 3, stars: 2 },
    lowValue: [],
    wrongRole: [],
    ...overrides,
    penalties: {
      fewItems: 0,
      noFullCarry: 0,
      wrongDamage: 0,
      noFrontLine: 0,
      lowValue: 0,
      looseComponents: 0,
      wrongRole: 0,
      ...overrides.penalties,
    },
  };
}
