import { describe, expect, it } from "vitest";
import { removeOtherPlayersNames, removePlayerName } from "@/lib/matches/extract";
import { displayNames, lobbySeats, nameFromId, ownGameName, PEEK_UNITS, toLobbyPeek, toLobbyView, withNames } from "@/lib/matches/lobby";
import type { CompanionsFile } from "@/lib/player/companion";
import { getSetLookup } from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

// The fixture is a real set match with names and PUUIDs scrubbed. Stored
// matches keep only the linked player's Riot ID, so tests use that form.
const full = fixture as RiotMatchDto;
const stored = removeOtherPlayersNames(full, LINKED_PUUID);
const setNumber = stored.info.tft_set_number;
const lookup = getSetLookup(setNumber);

function lobbyOf(raw: unknown, overrides: Partial<Parameters<typeof toLobbyView>[0]> = {}) {
  return toLobbyView({ raw, setNumber, lookup, viewerPuuid: LINKED_PUUID, companions: null, ...overrides });
}

function withParticipants(edit: (participants: RiotMatchDto["info"]["participants"]) => RiotMatchDto["info"]["participants"]) {
  const copy = structuredClone(stored);
  copy.info.participants = edit(copy.info.participants);
  return copy;
}

describe("toLobbyView", () => {
  const lobby = lobbyOf(stored)!;

  it("lists every player in finishing order", () => {
    expect(lobby.players.map((p) => p.placement)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(lobby.setNumber).toBe(setNumber);
    expect(lobby.setKnown).toBe(true);
  });

  it("marks the viewer's row by PUUID and names the others by place", () => {
    const you = lobby.players.filter((p) => p.isYou);
    expect(you).toHaveLength(1);
    expect(you[0].placement).toBe(7);
    expect(you[0].name).toBe("Practice Player");
    expect(lobby.players[0].name).toBe("Player 1");
    expect(lobby.players[7].name).toBe("Player 8");
  });

  it("shows a game name without its tag when the record has one", () => {
    const named = lobbyOf(full)!;
    expect(named.players[0].name).toBe("Other Player 1");
    expect(JSON.stringify(named)).not.toContain("#");
  });

  it("never carries PUUIDs or tags", () => {
    const text = JSON.stringify(lobbyOf(full));
    expect(text).not.toContain("fixture-puuid");
    for (const p of full.info.participants) {
      if (p.riotIdTagline) expect(text).not.toContain(`"${p.riotIdTagline}"`);
    }
  });

  it("marks no row when the viewer is not in the game", () => {
    expect(lobbyOf(stored, { viewerPuuid: "someone-else" })!.players.some((p) => p.isYou)).toBe(false);
    expect(lobbyOf(stored, { viewerPuuid: "" })!.players.some((p) => p.isYou)).toBe(false);
  });

  it("names every unit, item and trait from set data, with portraits", () => {
    expect(lobby.unresolved).toEqual([]);
    for (const player of lobby.players) {
      for (const { unit, items } of player.units) {
        expect(unit.cost).toBeGreaterThan(0);
        expect(unit.portraitUrl).toMatch(/^\/sets\/\d+\/units\//);
        for (const item of items) expect(item.imageUrl).toBeTruthy();
      }
    }
  });

  it("keeps each player's level, last round and gold", () => {
    const raw = stored.info.participants.find((p) => p.placement === 1)!;
    const first = lobby.players[0];
    expect(first.level).toBe(raw.level);
    expect(first.goldLeft).toBe(raw.gold_left);
    expect(first.lastStage).toMatch(/^\d-\d$/);
  });

  it("marks a game kept from an earlier Riot ID as yours even with that name removed", () => {
    const kept = removePlayerName(stored, LINKED_PUUID);
    const you = lobbyOf(kept)!.players.filter((p) => p.isYou);
    expect(you).toHaveLength(1);
    expect(you[0].name).toBe(`Player ${you[0].placement}`);
    expect(ownGameName(kept, LINKED_PUUID)).toBeNull();
  });

  it("leaves gold unknown, not 0, when the record has no gold number", () => {
    const noGold = withParticipants((ps) =>
      ps.map((p) => {
        if (p.placement !== 1) return p;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { gold_left, ...rest } = p;
        return rest as typeof p;
      }),
    );
    expect(lobbyOf(noGold)!.players[0].goldLeft).toBeNull();
  });

  it("orders units: three-item units first, then cost, then stars", () => {
    for (const player of lobby.players) {
      const keys = player.units.map((u) => [u.items.length >= 3 ? 1 : 0, u.unit.cost, u.stars]);
      const sorted = [...keys].sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]);
      expect(keys).toEqual(sorted);
      expect(player.units).toHaveLength(stored.info.participants.find((p) => p.placement === player.placement)!.units.length);
    }
  });

  it("keeps every trait with units: switched-on ones first in the game's order, then the rest", () => {
    for (const player of lobby.players) {
      const raw = stored.info.participants.find((p) => p.placement === player.placement)!;
      expect(player.traits).toHaveLength(raw.traits.filter((t) => t.num_units > 0).length);
      const on = player.traits.filter((t) => t.active);
      expect(on).toHaveLength(raw.traits.filter((t) => t.tier_current > 0 && t.num_units > 0).length);
      // Active ones come first, and only they have a tier.
      expect(player.traits.slice(0, on.length).every((t) => t.active)).toBe(true);
      for (const trait of player.traits) {
        expect(trait.name).not.toMatch(/_/);
        if (trait.active) {
          expect(trait.step).toBeGreaterThan(0);
          expect(trait.step).toBeLessThanOrEqual(trait.steps);
          expect(trait.tier).not.toBe("inactive");
        } else {
          expect(trait.tier).toBe("inactive");
          // An inactive trait says what it needs next: more units than it has.
          if (trait.nextAt !== null) expect(trait.nextAt).toBeGreaterThan(trait.numUnits);
        }
      }
    }
  });

  it("resolves augments to their name and picture", () => {
    for (const player of lobby.players) for (const a of player.augments) expect(a.name).not.toMatch(/_/);
  });

  it("hides damage and knockouts while Riot reports 0 for everyone", () => {
    expect(lobby.reports).toEqual({ damage: false, knockouts: false });
    const one = withParticipants((ps) => ps.map((p, i) => (i === 0 ? { ...p, total_damage_to_players: 40 } : p)));
    expect(lobbyOf(one)!.reports).toEqual({ damage: true, knockouts: false });
  });

  it("finds tactician pictures for every player", () => {
    const companions: CompanionsFile = {
      companions: Object.fromEntries(
        stored.info.participants.map((p, i) => [
          (p.companion as { content_ID: string }).content_ID,
          { name: `Tactician ${i}`, icon: `assets/loadouts/companions/tooltip_t${i}.png` },
        ]),
      ),
    };
    const pictured = lobbyOf(stored, { companions })!;
    for (const player of pictured.players) expect(player.tactician?.imageUrl).toMatch(/^https:\/\/raw\.communitydragon\.org\//);
    expect(lobby.players[0].tactician).toBeNull();
  });

  it("handles fewer than eight players", () => {
    const short = withParticipants((ps) => ps.filter((p) => p.placement <= 3));
    expect(lobbyOf(short)!.players.map((p) => p.placement)).toEqual([1, 2, 3]);
  });

  it("keeps duplicate units", () => {
    const dup = withParticipants((ps) => ps.map((p) => (p.placement === 1 ? { ...p, units: [p.units[0], p.units[0]] } : p)));
    const first = lobbyOf(dup)!.players[0];
    expect(first.units).toHaveLength(2);
    expect(first.units[0].unit.id).toBe(first.units[1].unit.id);
  });

  it("names unknown units and items from their IDs and lists them once", () => {
    const odd = withParticipants((ps) =>
      ps.map((p) =>
        p.placement === 1
          ? { ...p, units: [{ character_id: "TFT9_MissFortune", tier: 3, rarity: 4, itemNames: ["TFT_Item_MadeUpBlade", "TFT_Item_MadeUpBlade"] }] }
          : p,
      ),
    );
    const view = lobbyOf(odd)!;
    const [unit] = view.players[0].units;
    expect(unit.unit.name).toBe("Miss Fortune");
    expect(unit.unit.portraitUrl).toBeNull();
    expect(unit.stars).toBe(3);
    expect(unit.items.map((i) => i.name)).toEqual(["Made Up Blade", "Made Up Blade"]);
    expect(view.unresolved).toEqual(["TFT9_MissFortune", "TFT_Item_MadeUpBlade"]);
  });

  it("renders a game from a set without files: names, no pictures, the set said", () => {
    const old = lobbyOf(stored, { lookup: null, setNumber: 9 })!;
    expect(old.setKnown).toBe(false);
    expect(old.setNumber).toBe(9);
    expect(old.players).toHaveLength(8);
    for (const player of old.players) {
      for (const { unit } of player.units) {
        expect(unit.portraitUrl).toBeNull();
        expect(unit.name).not.toMatch(/_|Unknown/);
      }
      for (const trait of player.traits) expect(trait.name).not.toMatch(/_/);
    }
    expect(old.unresolved.length).toBeGreaterThan(0);
  });

  it("shows augments only when the catalogue knows them", () => {
    const knownItem = stored.info.participants.flatMap((p) => p.units.flatMap((u) => u.itemNames ?? []))[0];
    const aug = withParticipants((ps) => ps.map((p) => (p.placement === 1 ? { ...p, augments: [knownItem, "TFT_Augment_NotInFiles"] } : p)));
    expect(lobbyOf(aug)!.players[0].augments.map((a) => a.name)).toEqual([lookup!.item(knownItem)!.name]);
    expect(lobby.players[0].augments).toEqual([]);
  });

  it("returns null for a record with no players and skips broken entries", () => {
    expect(lobbyOf({})).toBeNull();
    expect(lobbyOf({ info: { participants: [] } })).toBeNull();
    const broken = lobbyOf({ info: { participants: [null, { placement: 2, units: [{ tier: 2 }], traits: "x", last_round: 0 }] } })!;
    expect(broken.players).toHaveLength(1);
    expect(broken.players[0].units).toEqual([]);
    expect(broken.players[0].lastStage).toBeNull();
  });
});

describe("toLobbyPeek", () => {
  it("keeps names, places and each player's first units", () => {
    const lobby = lobbyOf(stored)!;
    const peek = toLobbyPeek(lobby);
    expect(peek.players).toHaveLength(8);
    peek.players.forEach((p, i) => {
      const full = lobby.players[i];
      expect(p.name).toBe(full.name);
      expect(p.units.map((u) => u.name)).toEqual(full.units.slice(0, PEEK_UNITS).map((u) => u.unit.name));
      expect(p.more).toBe(Math.max(0, full.units.length - PEEK_UNITS));
    });
    expect(peek.players.find((p) => p.isYou)?.placement).toBe(7);
  });
});

describe("nameFromId", () => {
  it.each([
    ["TFT9_MissFortune", "Miss Fortune"],
    ["DA_Champ18_Base", "Champ"],
    ["DA_Component_RecurveBow", "Recurve Bow"],
    ["DA_18_EmblemMadeUp", "Made Up Emblem"],
    ["TFT_Item_HandOfJustice", "Hand of Justice"],
    ["TFT10_Brawler", "Brawler"],
    ["123", "123"],
  ])("%s → %s", (id, name) => {
    expect(nameFromId(id)).toBe(name);
  });
});

describe("looked-up names", () => {
  it("lists the other players' places and PUUIDs for the lookup, never the viewer", () => {
    const seats = lobbySeats(stored, LINKED_PUUID);
    expect(seats).toHaveLength(7);
    expect(seats.map((s) => s.placement)).not.toContain(7);
    expect(seats.every((s) => s.puuid.startsWith("fixture-puuid-other"))).toBe(true);
  });

  it("reads the viewer's own game name from the record", () => {
    expect(ownGameName(stored, LINKED_PUUID)).toBe("Practice Player");
    expect(ownGameName(stored, "nobody")).toBeNull();
  });

  it("shows the game name alone, adds the tag only on a clash, and leaves missing names out", () => {
    const names = displayNames(
      [
        { placement: 1, current: { gameName: "Sam", tagLine: "NA1" } },
        { placement: 2, current: { gameName: "sam", tagLine: "EUW" } },
        { placement: 3, current: { gameName: "Robin", tagLine: "123" } },
        { placement: 4, current: null },
        { placement: 5, current: { gameName: "Practice Player", tagLine: "X" } },
      ],
      "Practice Player",
    );
    expect(names).toEqual({ 1: "Sam#NA1", 2: "sam#EUW", 3: "Robin", 5: "Practice Player#X" });
  });

  it("fills names into the lobby and peek, keeping Player N where none was found and the viewer's row as it is", () => {
    const lobby = lobbyOf(stored)!;
    const named = withNames(lobby, { 1: "Sam", 7: "Someone else" });
    expect(named.players[0].name).toBe("Sam");
    expect(named.players[1].name).toBe("Player 2");
    expect(named.players.find((p) => p.isYou)?.name).toBe("Practice Player");
    expect(withNames(toLobbyPeek(lobby), { 2: "Robin" }).players[1].name).toBe("Robin");
  });
});
