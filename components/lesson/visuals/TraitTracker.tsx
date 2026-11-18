"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { TraitList } from "@/components/game/TraitList";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import type { UnitView } from "@/lib/sets/catalog";
import { boardLabel, PICTURE_WHAT, traitMembers, traitTrio } from "@/lib/lessons/example-boards";
import { TIER_WORD } from "@/lib/sets/tiers";
import { traitRows } from "@/lib/sets/trait-rows";
import { Delta } from "./Change";
import { Scene, SceneLabel, Stage } from "./Stage";
import { useFlip } from "./useFlip";

const BOARD_SIZE = 4;

/**
 * Units of one recommended board (lib/boards/examples) and the game's trait
 * list beside them: three of its units share a trait that switches on at 2
 * (lib/lessons/example-boards `traitTrio`); two of them start on a 4-space
 * board. Tap units on and off and watch each trait's count climb towards its
 * breakpoints and switch on.
 */
export function TraitTracker({ alt, board }: { alt: string; board: ExampleBoard | null }) {
  const trio = board ? traitTrio(board) : null;
  const units = trio?.units ?? [];
  const [onBoard, setOnBoard] = useState<string[]>(() => units.slice(0, 2).map((u) => u.id));
  /** The last unit moved and how each of its traits' counts changed. */
  const unitsRef = useRef<HTMLDivElement>(null);
  useFlip(unitsRef, "data-unit", onBoard.join("|"));
  const [last, setLast] = useState<{ key: number; name: string; on: boolean; changes: { name: string; to: number }[] } | null>(null);

  if (!board || units.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">{alt}</p>
      </Stage>
    );
  }

  const fielded = onBoard.map((id) => units.find((u) => u.id === id)!).filter(Boolean);
  const traitViews = board.final.traits;
  const traits = traitRows(fielded, traitViews, traitMembers(traitViews));
  const active = traits.filter((t) => t.active);
  const icons = Object.fromEntries(traitViews.map((t) => [t.id, t.iconUrl]));

  function toggle(id: string) {
    const unit = units.find((u) => u.id === id)!;
    const on = !onBoard.includes(id);
    if (on && onBoard.length >= BOARD_SIZE) return;
    const next = on ? [...onBoard, id] : onBoard.filter((u) => u !== id);
    const count = (traitId: string) => units.filter((u) => next.includes(u.id) && u.traits.some((t) => t.id === traitId)).length;
    setOnBoard(next);
    setLast((prev) => ({
      key: (prev?.key ?? 0) + 1,
      name: unit.name,
      on,
      changes: unit.traits.map((t) => ({ name: t.name, to: count(t.id) })),
    }));
  }
  const moved = last
    ? `${last.name} went ${last.on ? "on the board" : "back to the bench"}: ${last.changes.map((c) => `${c.name} ${last.on ? "up" : "down"} to ${c.to}`).join(", ")}. `
    : "";

  return (
    <Stage
      alt={alt}
      picture={boardLabel(board, PICTURE_WHAT.units)}
      caption={
        moved +
        (active.length === 0
          ? `No traits are on yet. Add units that share a trait. Board: ${onBoard.length} of ${BOARD_SIZE} spaces.`
          : `On: ${active.map((t) => `${t.name} (${t.count}, ${TIER_WORD[t.tier]})`).join(", ")}. Board: ${onBoard.length} of ${BOARD_SIZE} spaces.`)
      }
    >
      {/* Trait list beside the units once the picture is 32rem wide (a container query: it follows the column, not the window). */}
      <div className="@container">
      <Scene className="grid gap-4 @lg:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="min-h-24">
          <TraitList traits={traits} spoken emptyText="No units on the board yet." />
        </div>
        <div ref={unitsRef} className="min-w-0">
          {/* The board's spaces, then the bench: a tapped unit slides from one row to the other. */}
          <SceneLabel>
            Board · {onBoard.length} of {BOARD_SIZE} spaces
          </SceneLabel>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5 rounded-sm bg-game-navy/60 p-1.5">
            {Array.from({ length: BOARD_SIZE }, (_, i) => {
              const u = fielded[i];
              return u ? (
                <UnitButton key={u.id} unit={u} on full={false} icons={icons} onClick={() => toggle(u.id)} />
              ) : (
                <span key={`empty-${i}`} className="flex min-h-24 items-center justify-center rounded-sm border border-dashed border-game-slate text-xs text-ink-muted">
                  Empty
                </span>
              );
            })}
          </div>
          <SceneLabel className="mt-3">Bench · press a unit to put it on the board</SceneLabel>
          <div className="mt-1.5 grid min-h-24 grid-cols-4 gap-1.5">
            {units
              .filter((u) => !onBoard.includes(u.id))
              .map((u) => (
                <UnitButton key={u.id} unit={u} on={false} full={onBoard.length >= BOARD_SIZE} icons={icons} onClick={() => toggle(u.id)} />
              ))}
          </div>
        </div>
        {last && (
          <p key={last.key} className="m-0 flex animate-rise flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted @lg:col-span-2" aria-hidden="true">
            <span className="font-bold text-ink">
              {last.name} {last.on ? "on the board" : "to the bench"}
            </span>
            {last.changes.map((c) => (
              <span key={c.name} className="inline-flex items-center gap-1">
                {c.name}
                <Delta value={last.on ? 1 : -1} tone={last.on ? "good" : "neutral"} />
                <span className="tabular">{c.to}</span>
              </span>
            ))}
          </p>
        )}
      </Scene>
      </div>
    </Stage>
  );
}

/** One unit as a button: on the board it is lit with a trim ring; on the bench it is dimmed until tapped. */
function UnitButton({
  unit: u,
  on,
  full,
  icons,
  onClick,
}: {
  unit: UnitView;
  on: boolean;
  full: boolean;
  icons: Record<string, string | null>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-unit={u.id}
      aria-pressed={on}
      disabled={full}
      aria-label={`${u.name}: ${u.traits.map((t) => t.name).join(", ")}. ${on ? "On the board" : full ? "On the bench; the board is full" : "On the bench"}`}
      onClick={onClick}
      className={`relative flex min-h-24 min-w-0 cursor-pointer flex-col items-center gap-1 rounded-sm p-1.5 transition-[background-color,translate] duration-fast ease-snap disabled:cursor-not-allowed disabled:opacity-60 ${
        on ? "bg-game-navy ring-2 ring-game-trim" : "bg-game-navy/50 hover:-translate-y-0.5 hover:bg-game-navy"
      }`}
    >
      <UnitPortrait unit={u} sizes="112px" edge dim={!on} className="size-11 rounded-sm" />
      <span className="w-full truncate text-center text-xs font-bold text-ink">{u.name}</span>
      <span className="flex gap-0.5" aria-hidden="true">
        {u.traits.slice(0, 3).map((t) => (icons[t.id] ? <Image key={t.id} src={icons[t.id]!} alt="" width={14} height={14} className="opacity-80" /> : null))}
      </span>
    </button>
  );
}
