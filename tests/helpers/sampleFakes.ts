import type { BoardTier, QueuedMatch, RunSummary, SampleStore } from "@/lib/compstats/collect";
import type { CompactMatch, NameKey } from "@/lib/compstats/normalise";
import type { SampleTierName, SamplingCursors } from "@/lib/compstats/sampling";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "../fixtures/match.json";

type Row = QueuedMatch & { status: "queued" | "stored" | "skipped" | "failed"; reason?: string; runId: number };

/** In-memory SampleStore with the same rules as the Postgres one (unique match IDs, one save per match). */
export function createMemorySampleStore() {
  const matches: Row[] = [];
  const saved = new Map<number, { compact: CompactMatch; patch: string; patchBoundary: boolean; tiers: BoardTier[]; raw: Uint8Array }>();
  const names = new Map<string, number>();
  const runs: { id: number; status?: string; summary?: RunSummary; message?: string | null }[] = [];
  let locked = false;
  const store: SampleStore = {
    async tryLock() {
      if (locked) return false;
      locked = true;
      return true;
    },
    async unlock() {
      locked = false;
    },
    async startRun() {
      runs.push({ id: runs.length + 1 });
      return runs.length;
    },
    async lastCursors(): Promise<SamplingCursors | null> {
      for (let i = runs.length - 1; i >= 0; i--) if (runs[i].summary) return structuredClone(runs[i].summary!.cursors);
      return null;
    },
    async enqueue(ids, seedTier: SampleTierName, runId) {
      let added = 0;
      for (const matchId of ids) {
        if (matches.some((m) => m.matchId === matchId)) continue;
        matches.push({ id: matches.length + 1, matchId, seedTier, attempts: 0, status: "queued", runId });
        added++;
      }
      return added;
    },
    async nextQueued(limit) {
      return matches.filter((m) => m.status === "queued").slice(0, limit).map(({ id, matchId, seedTier, attempts }) => ({ id, matchId, seedTier, attempts }));
    },
    async queuedCount() {
      return matches.filter((m) => m.status === "queued").length;
    },
    async markAttempt(id, reason, maxAttempts) {
      const row = matches[id - 1];
      row.attempts++;
      row.reason = reason;
      if (row.attempts >= maxAttempts) row.status = "failed";
    },
    async markSkipped(id, reason) {
      Object.assign(matches[id - 1], { status: "skipped", reason });
    },
    async ensureNames(setNumber, keys: NameKey[]) {
      const out = new Map<string, number>();
      for (const { kind, apiName } of keys) {
        const k = `${setNumber}\u0000${kind}\u0000${apiName}`;
        if (!names.has(k)) names.set(k, names.size + 1);
        out.set(`${kind}\u0000${apiName}`, names.get(k)!);
      }
      return out;
    },
    async saveMatch(id, row) {
      if (matches[id - 1].status !== "queued" || saved.has(id)) return false;
      saved.set(id, row);
      matches[id - 1].status = "stored";
      return true;
    },
    async finishRun(runId, { status, summary, message }) {
      Object.assign(runs[runId - 1], { status, summary: structuredClone(summary), message });
    },
  };
  return { store, matches, saved, names, runs, lock: () => (locked = true) };
}

/** A copy of the fixture match with this ID and these PUUIDs in its seats. */
export function sampleMatch(id: string, puuids: string[], overrides: { queueId?: number; playedAt?: number } = {}): RiotMatchDto {
  const match = structuredClone(fixture) as RiotMatchDto;
  match.metadata.match_id = id;
  match.metadata.participants = [...puuids];
  match.info.participants.forEach((p, i) => (p.puuid = puuids[i]));
  if (overrides.queueId !== undefined) match.info.queue_id = overrides.queueId;
  if (overrides.playedAt !== undefined) match.info.game_datetime = overrides.playedAt;
  return match;
}
