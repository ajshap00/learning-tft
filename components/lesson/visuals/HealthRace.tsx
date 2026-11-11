"use client";

import { useState } from "react";
import rules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import { Stage, StageButton } from "./Stage";

/**
 * Eight players lose health round by round. The player ("You") is knocked out
 * third to last, finishing 3rd: a top-4 finish. A made-up example.
 */
const START = rules.startingHealth;
const PLAYERS: { name: string; health: number[] }[] = [
  { name: "You", health: [START, 92, 78, 60, 44, 25, 9, 0] },
  { name: "Player 2", health: [START, 90, 82, 70, 61, 50, 38, 20] },
  { name: "Player 3", health: [START, 95, 80, 66, 52, 41, 30, 12] },
  { name: "Player 4", health: [START, 85, 70, 52, 33, 15, 0, 0] },
  { name: "Player 5", health: [START, 80, 61, 40, 18, 0, 0, 0] },
  { name: "Player 6", health: [START, 82, 58, 30, 0, 0, 0, 0] },
  { name: "Player 7", health: [START, 70, 41, 0, 0, 0, 0, 0] },
  { name: "Player 8", health: [START, 55, 0, 0, 0, 0, 0, 0] },
];
const LAST = PLAYERS[0].health.length - 1;

/** Placement of a player once knocked out: 8 minus how many were out before them. */
function placementAt(step: number): Map<string, number> {
  const out = new Map<string, number>();
  let remaining = PLAYERS.length;
  for (let s = 1; s <= step; s++) {
    const fallen = PLAYERS.filter((p) => p.health[s] <= 0 && p.health[s - 1] > 0);
    for (const p of fallen) out.set(p.name, remaining);
    remaining -= fallen.length;
  }
  return out;
}

export function HealthRace({ alt }: { alt: string }) {
  const [step, setStep] = useState(0);
  const placements = placementAt(step);
  const yourPlace = placements.get("You");

  const caption =
    step === 0
      ? `Everyone starts with ${START} health. Press the button to play rounds.`
      : yourPlace
        ? `You were knocked out ${ordinal(yourPlace)}: a top-${rules.topPlacementCutoff} finish, so a good game.`
        : `After ${step} ${step === 1 ? "round" : "rounds"}: every lost fight costs health.`;

  return (
    <Stage
      alt={alt}
      caption={caption}
      controls={
        step < LAST ? (
          <StageButton onClick={() => setStep(step + 1)}>Play the next round</StageButton>
        ) : (
          <StageButton tone="quiet" onClick={() => setStep(0)}>
            Watch again
          </StageButton>
        )
      }
    >
      <ul className="list-none space-y-2 p-0">
        {PLAYERS.map((p) => {
          const hp = Math.max(0, p.health[step]);
          const place = placements.get(p.name);
          const you = p.name === "You";
          return (
            <li key={p.name} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-3 text-sm sm:grid-cols-[6.5rem_1fr_4rem]">
              <span className={`truncate font-bold ${you ? "text-accent" : place ? "text-ink-muted" : ""}`}>{p.name}</span>
              <span className="relative h-4 overflow-hidden rounded-full bg-sunken">
                <span
                  className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out ${
                    you ? "bg-accent" : "bg-correct"
                  } ${place ? "opacity-30" : ""}`}
                  style={{ width: `${(hp / START) * 100}%` }}
                />
              </span>
              <span className="text-right font-display tabular">
                {place ? (
                  <span className={place <= rules.topPlacementCutoff ? "text-correct" : "text-ink-muted"}>
                    {ordinal(place)}
                  </span>
                ) : (
                  hp
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Stage>
  );
}
