import type { RiotClient } from "@/lib/riot/client";
import type { MatchCache } from "@/lib/riot/matchCache";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "../fixtures/match.json";

export const LINKED_PUUID = "fixture-puuid-linked-player";

/** A copy of the fixture match with a different ID, queue, or time. */
export function makeMatch(
  id: string,
  overrides: { queueId?: number; playedAt?: number } = {},
): RiotMatchDto {
  const match = structuredClone(fixture) as RiotMatchDto;
  match.metadata.match_id = id;
  if (overrides.queueId !== undefined) {
    match.info.queue_id = overrides.queueId;
    match.info.queueId = overrides.queueId;
  }
  if (overrides.playedAt !== undefined) match.info.game_datetime = overrides.playedAt;
  return match;
}

export function createMemoryCache(initial: RiotMatchDto[] = []) {
  const stored = new Map(initial.map((m) => [m.metadata.match_id, m]));
  const puts: string[] = [];
  const cache: MatchCache = {
    async getMany(ids) {
      const found = new Map<string, RiotMatchDto>();
      for (const id of ids) {
        const match = stored.get(id);
        if (match) found.set(id, match);
      }
      return found;
    },
    async put(match) {
      puts.push(match.metadata.match_id);
      stored.set(match.metadata.match_id, match);
    },
  };
  return { cache, stored, puts };
}

/** A fake Riot client that serves matches from a list and counts calls. */
export function createFakeRiot(options: {
  matches?: RiotMatchDto[];
  ids?: string[];
  failOnMatch?: (id: string, callNumber: number) => Error | undefined;
}) {
  const byId = new Map((options.matches ?? []).map((m) => [m.metadata.match_id, m]));
  const calls = { account: 0, ids: 0, match: [] as string[] };
  const client: RiotClient = {
    async getAccountByRiotId(gameName, tagLine) {
      calls.account++;
      return { puuid: LINKED_PUUID, gameName, tagLine };
    },
    async getAccountByPuuid(puuid) {
      return { puuid, gameName: null, tagLine: null };
    },
    async getMatchIds(_puuid, { count }) {
      calls.ids++;
      return (options.ids ?? [...byId.keys()]).slice(0, count);
    },
    async getMatch(id) {
      calls.match.push(id);
      const error = options.failOnMatch?.(id, calls.match.length);
      if (error) throw error;
      const match = byId.get(id);
      if (!match) throw new Error(`no fake match ${id}`);
      return structuredClone(match);
    },
    async getLeagueEntries() {
      return [];
    },
    async getApexLeague() {
      return [];
    },
    async getLeagueEntriesPage() {
      return [];
    },
  };
  return { client, calls };
}
