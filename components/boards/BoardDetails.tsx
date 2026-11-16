"use client";

import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import type { BoardDetail } from "@/lib/boards/detail";

/*
 * A board's details for the Boards page's panel, loaded when the panel opens (audit B-17): the page
 * carries only the tiles, and each board's details come from /boards/data/<version>/<id> (static, like
 * the page; the version changes whenever any detail does, so a cached older shape never reaches this code),
 * with the card's own code loaded on first use. Loaded boards stay in memory, so closing the panel,
 * switching versions and opening a board again draw at once. Pointing at a tile starts the load early.
 * Details that fail to load, or that the card cannot draw, show "Try again" instead of breaking the panel;
 * a version the server no longer has (a deploy since this page loaded) reloads the page on "Try again".
 */
const loadCard = () => import("./BoardCard");
const BoardCard = lazy(() => loadCard().then((m) => ({ default: m.BoardCard })));

const loaded = new Map<string, BoardDetail>();
const loading = new Map<string, Promise<BoardDetail>>();
/** Boards whose data version the server no longer has: "Try again" reloads the page for them. */
const gone = new Set<string>();

/** Whether fetched details have the fields the card reads first (a guard, not a full check: the card's error boundary catches the rest). */
const isDetail = (d: unknown): d is BoardDetail =>
  typeof d === "object" && d !== null && typeof (d as BoardDetail).tier === "string" && Array.isArray((d as BoardDetail).pieces) && Array.isArray((d as BoardDetail).steps);

/** Starts loading a board's details (and the card's code); a failed load can be tried again, past the browser cache with `fresh`. */
export function prefetchBoard(id: string, version: string, fresh = false): Promise<BoardDetail> {
  void loadCard().catch(() => {});
  let request = loading.get(id);
  if (!request) {
    request = fetch(`/boards/data/${encodeURIComponent(version)}/${encodeURIComponent(id)}`, fresh ? { cache: "reload" } : undefined)
      .then((res) => {
        if (res.status === 404) gone.add(id);
        if (!res.ok) throw new Error(`Board ${id}: ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((detail) => {
        if (!isDetail(detail)) throw new Error(`Board ${id}: details in a shape this page cannot read`);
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

/** Shows `fallback` instead of the card when drawing it throws (details the card cannot read). */
class CardBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children;
  }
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

export function BoardDetails({ id, version }: { id: string; version: string }) {
  const [, setDrawn] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const detail = loaded.get(id) ?? null;

  useEffect(() => {
    if (loaded.has(id)) return;
    let live = true;
    prefetchBoard(id, version, attempt > 0).then(
      () => live && setDrawn((n) => n + 1),
      () => live && setFailed(id),
    );
    return () => {
      live = false;
    };
  }, [id, version, attempt]);

  const retry = () => {
    if (gone.has(id)) return window.location.reload();
    // Drop what this page holds for the board, so the retry fetches it again (past the browser cache).
    loaded.delete(id);
    loading.delete(id);
    setFailed(null);
    setAttempt((n) => n + 1);
  };
  const failure = (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-card bg-surface p-5 shadow-card">
      <p className="m-0 text-base">This board didn&apos;t load. Check your connection and try again.</p>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );

  if (failed === id && !detail) return failure;
  if (!detail) return <CardSkeleton />;
  return (
    // Keyed by board and attempt, so another board, or "Try again", draws afresh.
    <CardBoundary key={`${id}:${attempt}`} fallback={failure}>
      <Suspense fallback={<CardSkeleton />}>
        <BoardCard board={detail} />
      </Suspense>
    </CardBoundary>
  );
}
