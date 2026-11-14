import type { RiotMatchDto, RiotParticipantDto } from "@/lib/riot/types";
import type { SetLookup } from "@/lib/sets/lookup";
import { parseRole } from "@/lib/sets/roles";
import { itemDamage, itemRoleKind, roleSide } from "./board";
import type { GradeInput, GradeItem, GradeUnit, LobbyBoard } from "./types";

/**
 * Builds the grading input for one player from a stored raw match: unit
 * names, costs, roles and traits, item names and kinds, and trait names and
 * breakpoints are resolved from set data, so the grading functions stay pure.
 * Only set facts are read (never recommended boards or items). Other players
 * contribute only numbers and units (placement, level, units); their names are
 * never read.
 */
export function buildGradeInput(raw: RiotMatchDto, puuid: string, lookup: SetLookup): GradeInput | null {
  const me = raw.info.participants.find((p) => p.puuid === puuid);
  if (!me) return null;

  const roleFacts = (saved: ReturnType<SetLookup["item"]>): Pick<GradeItem, "kind" | "damage"> => {
    const kind = itemRoleKind({ stats: saved?.stats, category: saved?.category, description: saved?.description });
    const damage = kind === "offensive" ? itemDamage(saved?.stats) : null;
    return damage ? { kind, damage } : { kind };
  };
  const item = (id: string): GradeItem => {
    const saved = lookup.item(id);
    const isComponent = lookup.isComponent(id);
    return {
      id,
      isComponent,
      name: saved?.name ?? id,
      ...(isComponent ? {} : roleFacts(saved)),
      ...(saved?.trait ? { trait: saved.trait } : {}),
    };
  };
  const units = (participant: RiotParticipantDto): GradeUnit[] =>
    (participant.units ?? []).map((unit) => {
      const saved = lookup.unit(unit.character_id);
      const role = parseRole(saved?.role);
      return {
        characterId: unit.character_id,
        name: saved?.name ?? unit.character_id,
        cost: saved?.cost ?? 0,
        stars: unit.tier,
        items: (unit.itemNames ?? []).map(item),
        side: roleSide(role === "unknown" ? "unknown" : role.job),
        ...(role === "unknown" ? {} : { damage: role.damage, job: role.job }),
        traits: saved?.traits ?? [],
      };
    });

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
      // A missing number stays unknown (null), so Gold is left out instead of scoring as 0 gold.
      goldLeft: typeof me.gold_left === "number" ? me.gold_left : null,
      units: units(me),
      traits: (me.traits ?? []).map((trait) => {
        const saved = lookup.trait(trait.name);
        return {
          name: trait.name,
          numUnits: trait.num_units,
          style: trait.style,
          tierCurrent: trait.tier_current,
          label: saved?.name ?? trait.name,
          breakpoints: saved?.breakpoints ?? [],
        };
      }),
    },
    lobby,
  };
}
