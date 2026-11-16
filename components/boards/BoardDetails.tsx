"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import type { BoardDetail } from "@/lib/boards/detail";

/*
 * A board's details for the Boards page's panel, loaded when the panel opens (audit B-17): the page
 * carries only the tiles, and each board's details come from /boards/data/<id> (static, like the page),
 * with the card's own code loaded on first use. Loaded boards stay in memory, so closing the panel,
 * switching versions and opening a board again draw at once. Pointing at a tile starts the load early.
 */
const loadCard = () => import("./BoardCard");
const BoardCard = lazy(() => loadCard().then((m) => ({ default: m.BoardCard })));

const loaded = new Map<string, BoardDetail>();
const loading = new Map<string, Promise<BoardDetail>>();

/** Starts loading a board's details (and the card's code); a failed load can be tried again. */
export function prefetchBoard(id: string): Promise<BoardDetail> {
  void loadCard().catch(() => {});
  let request = loading.get(id);
  if (!request) {
    request = fetch(`/boards/data/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Board ${id}: ${res.status}`);
        return res.json() as Promise<BoardDetail>;
      })
      .then((detail) => {
        loaded.set(id, detail);
        return detail;
      })
      .catch((error: unknown) => {
        loading.delete(id);
        throw error;
      });
    loading.set(id, request);
  }
  return request;
}

/** Shaped like the card's top (header, plan, stage blocks, board), so nothing jumps when it arrives. */
function CardSkeleton() {
  return (
    <Skeleton label="Loading the board…" className="sm:rounded-card sm:bg-surface sm:p-5 sm:shadow-card">
      <Bone className="h-8 w-72 max-w-full" />
      <Bone className="mt-3 h-6 w-40" />
      <Bone className="mt-6 h-5 w-32" />
      <Bone className="mt-3 h-7 max-w-prose" />
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-28" />
        ))}
      </div>
      <Bone className="mt-6 aspect-[2/1] max-w-[46rem] rounded-card" />
    </Skeleton>
  );
}

export function BoardDetails({ id }: { id: string }) {
  const [, setVersion] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const detail = loaded.get(id) ?? null;

  useEffect(() => {
    if (loaded.has(id)) return;
    let live = true;
    prefetchBoard(id).then(
      () => live && setVersion((n) => n + 1),
      () => live && setFailed(id),
    );
    return () => {
      live = false;
    };
  }, [id, attempt]);

  if (failed === id && !detail) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-card bg-surface p-5 shadow-card">
        <p className="m-0 text-base">This board didn&apos;t load. Check your connection and try again.</p>
        <Button
          variant="secondary"
          onClick={() => {
            setFailed(null);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!detail) return <CardSkeleton />;
  return (
    <Suspense fallback={<CardSkeleton />}>
      <BoardCard board={detail} />
    </Suspense>
  );
}
