"use client";

import { useState } from "react";
import { Stage } from "./Stage";

/** Example traits only: each set has its own traits and numbers. */
const TRAITS = [
  { id: "A", steps: [2, 4] },
  { id: "B", steps: [2] },
  { id: "C", steps: [3] },
];
const UNITS = [
  { id: 1, traits: ["A", "B"] },
  { id: 2, traits: ["A"] },
  { id: 3, traits: ["A", "C"] },
  { id: 4, traits: ["B", "C"] },
  { id: 5, traits: ["A", "C"] },
  { id: 6, traits: ["C"] },
];
const BOARD_SIZE = 4;
const TIER_NAMES = ["bronze", "silver"];

/** Put example units on a 4-slot board and watch traits switch on. */
export function TraitTracker({ alt }: { alt: string }) {
  const [onBoard, setOnBoard] = useState<number[]>([1, 2]);

  const counts = Object.fromEntries(
    TRAITS.map((t) => [t.id, UNITS.filter((u) => onBoard.includes(u.id) && u.traits.includes(t.id)).length]),
  );
  const tierOf = (id: string) => TRAITS.find((t) => t.id === id)!.steps.filter((s) => counts[id] >= s).length;
  const active = TRAITS.filter((t) => tierOf(t.id) > 0);

  function toggle(id: number) {
    setOnBoard((board) =>
      board.includes(id) ? board.filter((u) => u !== id) : board.length < BOARD_SIZE ? [...board, id] : board,
    );
  }

  return (
    <Stage
      alt={alt}
      caption={
        active.length === 0
          ? "No traits are on yet. Add units that share a trait."
          : `On: ${active.map((t) => `trait ${t.id} (${TIER_NAMES[tierOf(t.id) - 1]})`).join(", ")}. Board: ${onBoard.length} of ${BOARD_SIZE} slots.`
      }
    >
      <p className="text-sm font-bold text-ink-muted">Tap units to put them on the board or take them off (example traits)</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {UNITS.map((u) => {
          const isOn = onBoard.includes(u.id);
          const full = !isOn && onBoard.length >= BOARD_SIZE;
          return (
            <button
              key={u.id}
              type="button"
              aria-pressed={isOn}
              disabled={full}
              onClick={() => toggle(u.id)}
              className={`flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-control p-2 transition-[background-color,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                isOn ? "-translate-y-1 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
              }`}
            >
              <span className="text-sm font-bold">Unit {u.id}</span>
              <span className="flex gap-1">
                {u.traits.map((t) => (
                  <span key={t} className="rounded bg-paper px-1.5 font-display text-xs text-accent">
                    {t}
                  </span>
                ))}
              </span>
              <span className="text-xs text-ink-muted">{isOn ? "On board" : "Bench"}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-5 grid list-none gap-2 p-0 sm:grid-cols-3">
        {TRAITS.map((t) => {
          const tier = tierOf(t.id);
          return (
            <li
              key={t.id}
              className={`rounded-control px-3 py-2 transition-colors duration-300 ${
                tier === 2 ? "bg-accent text-on-accent" : tier === 1 ? "bg-correct-tint text-correct" : "bg-sunken text-ink-muted"
              }`}
            >
              <span className="font-display">Trait {t.id}</span>{" "}
              <span className="text-sm font-bold">
                {counts[t.id]} / {t.steps.join(" / ")} · {tier > 0 ? TIER_NAMES[tier - 1] : "off"}
              </span>
            </li>
          );
        })}
      </ul>
    </Stage>
  );
}
