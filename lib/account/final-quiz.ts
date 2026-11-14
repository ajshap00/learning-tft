import type { TrackId } from "@/lib/lessons/types";
import { pruneResults, type FinalResults } from "@/lib/quizzes/final";
import type { AttemptResult } from "@/lib/quizzes/history";

/**
 * Final quiz results kept on the server for a signed-in player
 * (FinalQuizResult rows), mirroring the browser's learning-tft:final-quiz:v1
 * results: per track the newest FINAL_QUIZ.resultsKept plus the best, the
 * same pruneResults on both sides.
 */

export type StoredFinalResult = { id: string; trackId: string; right: number; total: number; at: number };

/** Storage these need, inside one transaction (the database in lib/db/store.ts, Maps in tests). */
export interface FinalQuizTx {
  /** Locks this user's rows until the transaction ends, so two saves run one after the other. */
  lockUser(userId: string): Promise<void>;
  listFinalResults(userId: string): Promise<StoredFinalResult[]>;
  insertFinalResults(userId: string, rows: { trackId: TrackId; result: AttemptResult }[]): Promise<void>;
  deleteFinalResults(userId: string, ids: string[]): Promise<void>;
}

export interface FinalQuizStore {
  transaction<T>(work: (tx: FinalQuizTx) => Promise<T>): Promise<T>;
}

const key = (r: AttemptResult) => `${r.at}:${r.right}:${r.total}`;

/** Stored rows in the browser's shape, per track (unknown tracks skipped), pruned. */
function toResults(rows: StoredFinalResult[], tracks: readonly TrackId[]): FinalResults {
  const out: FinalResults = {};
  for (const track of tracks) {
    const list = pruneResults(rows.filter((r) => r.trackId === track));
    if (list.length > 0) out[track] = list;
  }
  return out;
}

/** The account's final quiz results. */
export async function getFinalResults(store: FinalQuizStore, userId: string, tracks: readonly TrackId[]): Promise<FinalResults> {
  return store.transaction(async (tx) => toResults(await tx.listFinalResults(userId), tracks));
}

/**
 * Adds these results (one finished quiz, or a browser's whole copy on the
 * first upload) to the account. A result already stored (same track, time
 * and score, as a resent one) is stored once; each track is then pruned to
 * what pruneResults keeps, deleting older rows. Returns every track's results.
 */
export async function saveFinalResults(
  store: FinalQuizStore,
  userId: string,
  incoming: { trackId: TrackId; result: AttemptResult }[],
  tracks: readonly TrackId[],
): Promise<FinalResults> {
  return store.transaction(async (tx) => {
    await tx.lockUser(userId);
    const rows = await tx.listFinalResults(userId);
    const inserts: { trackId: TrackId; result: AttemptResult }[] = [];
    const deletes: string[] = [];
    for (const track of tracks) {
      const stored = rows.filter((r) => r.trackId === track);
      const added = incoming.filter((i) => i.trackId === track).map((i) => i.result);
      const keep = new Set(pruneResults([...stored, ...added]).map(key));
      const have = new Set<string>();
      for (const row of stored) {
        const k = key(row);
        if (keep.has(k) && !have.has(k)) have.add(k);
        else deletes.push(row.id);
      }
      for (const result of added) {
        const k = key(result);
        if (keep.has(k) && !have.has(k)) {
          have.add(k);
          inserts.push({ trackId: track, result: { right: result.right, total: result.total, at: result.at } });
        }
      }
    }
    if (deletes.length > 0) await tx.deleteFinalResults(userId, deletes);
    if (inserts.length > 0) await tx.insertFinalResults(userId, inserts);
    return toResults(await tx.listFinalResults(userId), tracks);
  });
}
