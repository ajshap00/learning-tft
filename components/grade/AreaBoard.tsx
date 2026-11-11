"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { AreaTileData } from "@/lib/matches/area-tiles";
import { GradeTile } from "./GradeTile";


/**
 * The game's board: six category tiles. Tiles flip in once when the board
 * appears; choosing a tile shows its detail underneath. Built as tabs, so
 * arrow keys move between tiles.
 */
export function AreaBoard({ tiles }: { tiles: AreaTileData[] }) {
  const baseId = useId();
  const initial = Math.max(0, tiles.findIndex((t) => t.focus));
  const [selected, setSelected] = useState(initial);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tiles[selected];

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const columns = window.matchMedia("(min-width: 640px)").matches ? 3 : 2;
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    };
    let next: number | null = null;
    if (event.key in moves) next = (index + moves[event.key] + tiles.length) % tiles.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tiles.length - 1;
    if (next === null) return;
    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="The six areas of your coaching grade"
        className="perspective-stage grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {tiles.map((tile, i) => {
          const isSelected = i === selected;
          return (
            <button
              key={tile.area}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${i}`}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelected(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              style={{ animationDelay: `${120 + i * 70}ms` }}
              className={`animate-flip-in relative flex min-h-28 cursor-pointer flex-col justify-between rounded-card p-4 text-left transition-[background-color,transform,box-shadow] duration-200 ease-out ${
                isSelected
                  ? "bg-raised shadow-lift ring-2 ring-accent"
                  : "bg-surface shadow-card hover:-translate-y-0.5 hover:bg-raised"
              }`}
            >
              <span className="flex items-start justify-between gap-2">
                <GradeTile letter={tile.letter} decorative />
                {tile.focus && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-on-primary">
                    Try this next
                  </span>
                )}
              </span>
              <span className="mt-3 block">
                <span className="block font-extrabold leading-tight">{tile.name}</span>
                <span className="block text-sm text-ink-muted">{tile.short}</span>
              </span>
              <span className="sr-only">
                {tile.letter ? `Grade ${tile.letter}, ${tile.label}.` : "Not enough data."}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${selected}`}
        className="mt-4 rounded-card bg-sunken p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-2xl">{current.name}</h3>
          <p className="text-base font-bold text-ink-muted">
            {current.letter ? `${current.letter}, ${current.label}` : "Not enough data"}
            {current.letter && current.area !== "result" && (
              <span className="font-normal"> · {current.short}</span>
            )}
          </p>
        </div>
        <p className="mt-2 text-lg">{current.fact}</p>
        <p className="mt-3 max-w-prose text-base text-ink-muted">{current.measures}</p>
        {current.lesson && (
          <p className="mt-3">
            <Link
              href={current.lesson.href}
              className="inline-flex min-h-12 items-center rounded-control font-bold text-primary underline hover:text-ink"
            >
              Lesson: {current.lesson.title}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
