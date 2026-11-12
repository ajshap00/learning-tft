"use client";

import { useState } from "react";
import { SCREEN_AREAS, type ScreenAreaId } from "./screen-areas";

/** Where each part sits in the map's grid (three columns, five rows). */
const PLACE: Record<ScreenAreaId, string> = {
  traits: "col-start-1 row-start-1 row-span-2",
  stage: "col-start-2 row-start-1",
  players: "col-start-3 row-start-1 row-span-3",
  board: "col-start-2 row-start-2",
  items: "col-start-1 row-start-3",
  bench: "col-start-2 row-start-3",
  level: "col-start-1 row-start-4 row-span-2",
  gold: "col-start-2 col-span-2 row-start-4",
  shop: "col-start-2 col-span-2 row-start-5",
};

const ORDER: ScreenAreaId[] = ["stage", "traits", "board", "players", "items", "bench", "gold", "level", "shop"];

/**
 * A labelled map of the game screen: plain boxes in our own style, not a
 * picture of the game. Each part is a button; the chosen part is lit and
 * explained below. `highlight` starts on one part, for a lesson about it.
 */
export function ScreenMap({ highlight }: { highlight?: ScreenAreaId }) {
  const [picked, setPicked] = useState<ScreenAreaId>(highlight ?? "shop");
  const area = SCREEN_AREAS[picked];

  return (
    <div className="max-w-3xl">
      <div
        role="group"
        aria-label="Parts of the game screen"
        className="grid grid-cols-[4.75rem_minmax(0,1fr)_4.75rem] grid-rows-[3rem_minmax(7rem,1fr)_3rem_3rem_3.5rem] gap-1.5 rounded-card bg-sunken p-2 shadow-card sm:grid-cols-[7rem_minmax(0,1fr)_7rem] sm:gap-2 sm:p-3"
      >
        {ORDER.map((id) => {
          const selected = id === picked;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => setPicked(id)}
              className={`relative flex min-h-12 cursor-pointer items-center justify-center overflow-hidden rounded-control px-1 text-center text-sm leading-tight font-bold transition-colors duration-150 sm:text-base ${PLACE[id]} ${
                selected ? "bg-accent text-on-accent" : "bg-surface text-ink shadow-card hover:bg-raised"
              }`}
            >
              {id === "board" && <BoardDots selected={selected} />}
              <span className="relative">{SCREEN_AREAS[id].label}</span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 rounded-control bg-surface px-4 py-3 text-base shadow-card">
        <strong className="font-bold text-accent">{area.name}. </strong>
        {area.text}
      </p>
    </div>
  );
}

/** Four rows of dots standing in for the board's spaces. Decoration only. */
function BoardDots({ selected }: { selected: boolean }) {
  return (
    <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-2 opacity-30">
      {[0, 1, 2, 3].map((row) => (
        <span key={row} className={`flex gap-2 ${row % 2 === 1 ? "translate-x-2.5" : ""}`}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <span key={i} className={`size-3 rounded-full ${selected ? "bg-on-accent" : "bg-ink-muted"}`} />
          ))}
        </span>
      ))}
    </span>
  );
}
