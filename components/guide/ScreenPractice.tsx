"use client";

import { useState } from "react";
import { FRAMES, usePlayOnChange } from "@/components/game/motion";
import { freePlaySetup } from "@/content/lessons/practice";
import { GameScreen, type GameScreenMode } from "@/components/game/GameScreen";
import type { SandboxKit } from "@/lib/game/sandbox";
import type { DemoScreen } from "@/lib/sets/demo-screen";

const MODES: { id: GameScreenMode; label: string }[] = [
  { id: "look", label: "Look around" },
  { id: "play", label: "Practice round" },
];

/**
 * The cheat sheet's game screen with a two-way switch: "Look around" (the
 * labelled picture) or "Practice round" (the same moment, playable: buy,
 * sell, reroll, buy experience, move units, give items). Made up for
 * practice; it never reads a live game.
 */
export function ScreenPractice({ screen, kit }: { screen: DemoScreen; kit: SandboxKit }) {
  const [mode, setMode] = useState<GameScreenMode>("look");
  // Switching fades the new picture in (the "Your turn" badge pops on top of it).
  const swap = usePlayOnChange<HTMLDivElement, GameScreenMode>(mode, FRAMES.fadeUp, { speed: "move", id: "mode-switch" });
  return (
    <div>
      {/* Two equal segments with one raised thumb that slides to the picked one (the full width on a phone). */}
      <div role="group" aria-label="How to use the picture" className="relative mb-3 inline-grid grid-cols-2 gap-1 rounded-card bg-sunken p-1 ring-1 ring-line max-sm:mb-2 max-sm:grid max-sm:w-full">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.375rem)] rounded-control bg-raised shadow-lift transition-[translate] duration-base ease-snap ${
            mode === "play" ? "translate-x-[calc(100%+0.25rem)]" : ""
          }`}
        />
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`relative min-h-11 cursor-pointer rounded-control px-4 text-body font-bold transition-[color,scale] duration-fast active:scale-[0.97] ${
              mode === m.id ? "text-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div ref={swap}>
        {mode === "look" ? (
          <GameScreen key="look" screen={screen} variant="reference" />
        ) : (
          <GameScreen key="play" screen={screen} mode="play" kit={kit} setup={freePlaySetup(screen)} seed={11} variant="reference" />
        )}
      </div>
    </div>
  );
}
