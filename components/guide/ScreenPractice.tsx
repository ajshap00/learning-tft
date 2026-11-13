"use client";

import { useState } from "react";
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
  return (
    <div>
      <div role="group" aria-label="How to use the picture" className="mb-3 inline-grid grid-cols-2 gap-1 rounded-card bg-sunken p-1 ring-1 ring-line">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`min-h-11 cursor-pointer rounded-control px-4 text-[0.9375rem] font-bold transition-colors duration-150 ${
              mode === m.id ? "bg-raised text-ink shadow-lift" : "bg-transparent text-ink-muted hover:bg-surface hover:text-ink"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === "look" ? (
        <GameScreen key="look" screen={screen} />
      ) : (
        <GameScreen key="play" screen={screen} mode="play" kit={kit} setup={freePlaySetup(screen)} seed={11} />
      )}
    </div>
  );
}
