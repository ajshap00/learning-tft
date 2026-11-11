import type {
  GradeInput,
  GradeItem,
  GradeTrait,
  GradeUnit,
  LobbyBoard,
  PlayerBoard,
} from "@/lib/rating/types";

/** n finished items. */
export function finished(n: number): GradeItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `Finished_${i}`, isComponent: false }));
}

/** n unbuilt item components. */
export function components(n: number): GradeItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `X_Component_${i}`, isComponent: true }));
}

export function unit(cost: number, stars = 1, items: GradeItem[] = []): GradeUnit {
  return { characterId: `Unit_${cost}_${stars}`, cost, stars, items };
}

/** n identical units. */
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
