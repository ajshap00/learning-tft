import { describe, expect, it, vi } from "vitest";
import { removeOtherPlayersNames } from "@/lib/matches/extract";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";
import { LINKED_PUUID } from "./helpers/riotFakes";

const lookups: string[][] = [];
let fail = false;

vi.mock("@/lib/riot", () => ({
  getRiotClient: () => ({}),
  getNameCache: () => ({
    async lookup(_client: unknown, puuids: string[]) {
      lookups.push(puuids);
      if (fail) throw new Error("expired key");
      return new Map(puuids.map((p, i) => [p, i === 0 ? null : { gameName: `Current ${i}`, tagLine: "T" }]));
    },
  }),
}));

const { getLobbyPeek, lookupLobbyNames } = await import("@/lib/matches/detail");

const stored = removeOtherPlayersNames(fixture as RiotMatchDto, LINKED_PUUID);

/** A database with only the one read the peek needs: any write would throw. */
function readOnlyPrisma() {
  const findUnique = vi.fn(async () => ({ match: { queueId: stored.info.queue_id, setNumber: stored.info.tft_set_number, region: "americas", raw: stored } }));
  return { prisma: { playerMatch: { findUnique } } as never, findUnique };
}

describe("lobby names", () => {
  it("looks up the other seven players and fills in what was found", async () => {
    const names = await lookupLobbyNames(stored, "americas", LINKED_PUUID);
    expect(lookups.at(-1)).toHaveLength(7);
    expect(Object.keys(names)).toHaveLength(6);
  });

  it("gives no names when the lookup fails, so the lobby keeps Player N", async () => {
    fail = true;
    await expect(lookupLobbyNames(stored, "americas", LINKED_PUUID)).resolves.toEqual({});
    fail = false;
  });

  it("fills the peek with current names, reads the database once and writes nothing", async () => {
    const { prisma, findUnique } = readOnlyPrisma();
    const peek = await getLobbyPeek(prisma, "user-1", stored.metadata.match_id, LINKED_PUUID);
    expect(findUnique).toHaveBeenCalledTimes(1);
    const names = peek!.players.map((p) => p.name);
    expect(names).toContain("Player 1");
    expect(names.filter((n) => n.startsWith("Current"))).toHaveLength(6);
    expect(peek!.players.find((p) => p.isYou)?.name).toBe("Practice Player");
    expect(JSON.stringify(peek)).not.toContain("fixture-puuid");
  });
});
