import type { RiotMatchDto, RiotParticipantDto } from "@/lib/riot/types";
import type { SetLookup } from "@/lib/sets/lookup";
import type { GradeInput, GradeUnit, LobbyBoard } from "./types";

/**
 * Builds the grading input for one player from a stored raw match: unit
 * costs and item kinds are resolved from set data, so the grading functions
 * stay pure. Other players contribute only numbers (placement, level, units);
 * their names are never read.
 */
export function buildGradeInput(raw: RiotMatchDto, puuid: string, lookup: SetLookup): GradeInput | null {
  const me = raw.info.participants.find((p) => p.puuid === puuid);
  if (!me) return null;

  const units = (participant: RiotParticipantDto): GradeUnit[] =>
    (participant.units ?? []).map((unit) => ({
      characterId: unit.character_id,
      cost: lookup.unit(unit.character_id)?.cost ?? 0,
      stars: unit.tier,
      items: (unit.itemNames ?? []).map((id) => ({ id, isComponent: lookup.isComponent(id) })),
    }));

  const lobby: LobbyBoard[] = raw.info.participants.map((participant) => ({
    placement: participant.placement,
    level: participant.level,
    units: units(participant),
  }));

  return {
    player: {
      placement: me.placement,
      level: me.level,
      lastRound: me.last_round,
      goldLeft: me.gold_left ?? 0,
      units: units(me),
      traits: (me.traits ?? []).map((trait) => ({
        name: trait.name,
        numUnits: trait.num_units,
        style: trait.style,
        tierCurrent: trait.tier_current,
      })),
    },
    lobby,
  };
}
