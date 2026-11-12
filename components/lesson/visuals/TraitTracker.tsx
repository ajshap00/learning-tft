"use client";

import Image from "next/image";
import { useState } from "react";
import { TraitList } from "@/components/game/TraitList";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import type { LessonArt } from "@/lib/lessons/art";
import { traitRows } from "@/lib/sets/trait-rows";
import { Stage } from "./Stage";

const BOARD_SIZE = 4;
const TIER_NAMES = ["bronze", "silver", "gold", "prismatic"];

/**
 * Real units from the current set (the demo team, picked by shared traits)
 * and the game's trait list beside them: tap units onto a 4-space board and
 * watch each trait's count climb towards its breakpoints and switch on.
 */
export function TraitTracker({ alt, team }: { alt: string; team: LessonArt["team"] }) {
  const units = team?.units ?? [];
  const [onBoard, setOnBoard] = useState<string[]>(() => units.slice(0, 2).map((u) => u.id));

  if (!team || units.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">{alt}</p>
      </Stage>
    );
  }

  const fielded = units.filter((u) => onBoard.includes(u.id));
  const traits = traitRows(fielded, team.traits, team.members);
  const active = traits.filter((t) => t.active);
  const icons = Object.fromEntries(team.traits.map((t) => [t.id, t.iconUrl]));

  function toggle(id: string) {
    setOnBoard((board) =>
      board.includes(id) ? board.filter((u) => u !== id) : board.length < BOARD_SIZE ? [...board, id] : board,
    );
  }

  const tier = (t: (typeof traits)[number]) => TIER_NAMES[t.breakpoints.filter((n) => t.count >= n).length - 1] ?? "on";

  return (
    <Stage
      alt={alt}
      picture
      caption={
        active.length === 0
          ? `No traits are on yet. Add units that share a trait. Board: ${onBoard.length} of ${BOARD_SIZE} spaces.`
          : `On: ${active.map((t) => `${t.name} (${t.count}, ${tier(t)})`).join(", ")}. Board: ${onBoard.length} of ${BOARD_SIZE} spaces.`
      }
    >
      <div className="grid gap-4 rounded-control bg-game-deep/70 p-3 sm:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="min-h-24">
          <TraitList traits={traits} spoken emptyText="No units on the board yet." />
        </div>
        <div>
          <p className="m-0 text-xs font-bold text-ink-muted">Tap units to put them on the board or take them off</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {units.map((u) => {
              const isOn = onBoard.includes(u.id);
              const full = !isOn && onBoard.length >= BOARD_SIZE;
              return (
                <button
                  key={u.id}
                  type="button"
                  aria-pressed={isOn}
                  disabled={full}
                  aria-label={`${u.name}: ${u.traits.map((t) => t.name).join(", ")}. ${isOn ? "On the board" : "On the bench"}`}
                  onClick={() => toggle(u.id)}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-sm p-1.5 transition-[background-color,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                    isOn ? "-translate-y-0.5 bg-game-navy ring-2 ring-game-trim" : "bg-game-navy/50 hover:bg-game-navy"
                  }`}
                >
                  <UnitPortrait unit={u} sizes="112px" edge dim={!isOn} className="size-12 rounded-sm" />
                  <span className="w-full truncate text-center text-xs font-bold text-ink">{u.name}</span>
                  <span className="flex gap-0.5" aria-hidden="true">
                    {u.traits.slice(0, 3).map((t) =>
                      icons[t.id] ? (
                        <Image key={t.id} src={icons[t.id]!} alt="" width={14} height={14} className="opacity-80" />
                      ) : null,
                    )}
                  </span>
                  <span className="text-[10px] text-ink-muted">{isOn ? "On board" : "Bench"}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Stage>
  );
}
