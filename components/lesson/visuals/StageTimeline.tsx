"use client";

import { useState } from "react";
import rules from "@/data/rules.json";
import { Stage } from "./Stage";

type Kind = "carousel" | "monsters" | "fight" | "augment";

const KIND_LOOK: Record<Kind, { label: string; tile: string; letter: string }> = {
  fight: { label: "Fight a player", tile: "bg-raised text-ink", letter: "F" },
  monsters: { label: "Monsters", tile: "bg-correct-tint text-correct", letter: "M" },
  carousel: { label: "Carousel", tile: "bg-accent text-on-accent", letter: "C" },
  augment: { label: "Augment, then fight", tile: "bg-primary text-on-primary", letter: "A" },
};

const DESCRIBE: Record<Kind, string> = {
  fight: "Your team fights another player's team on its own. Lose and you lose health.",
  monsters: "Monsters fight your team. Beat them to collect gold and item parts.",
  carousel:
    "Everyone grabs one unit holding an item from a shared circle. Players with the lowest health pick first.",
  augment: "Pick one of three augments, a strong bonus for the rest of the game. Then the round's fight starts.",
};

const augments = new Set(rules.augmentRounds.match(/\d-\d/g) ?? []);

function kindOf(stage: number, round: number): Kind {
  if (stage === 1) return round === 1 ? "carousel" : "monsters";
  if (augments.has(`${stage}-${round}`)) return "augment";
  if (round === rules.carouselRound) return "carousel";
  if (round === rules.monsterRound) return "monsters";
  return "fight";
}

const STAGES = [1, 2, 3, 4, 5].map((stage) => ({
  stage,
  rounds: Array.from({ length: stage === 1 ? 4 : 7 }, (_, i) => i + 1),
}));

/** Stages 1 to 5 as rows of round tiles; tap a round to see what happens. */
export function StageTimeline({ alt }: { alt: string }) {
  const [picked, setPicked] = useState({ stage: 2, round: rules.carouselRound });
  const kind = kindOf(picked.stage, picked.round);

  return (
    <Stage
      alt={alt}
      caption={
        <>
          <strong className="font-bold">
            Round {picked.stage}-{picked.round}: {KIND_LOOK[kind].label}.
          </strong>{" "}
          {DESCRIBE[kind]}
        </>
      }
    >
      <div className="space-y-2">
        {STAGES.map(({ stage, rounds }) => (
          <div key={stage} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-sm font-bold text-ink-muted">Stage {stage}</span>
            <div className="flex flex-wrap gap-1.5">
              {rounds.map((round) => {
                const k = kindOf(stage, round);
                const isPicked = picked.stage === stage && picked.round === round;
                return (
                  <button
                    key={round}
                    type="button"
                    aria-pressed={isPicked}
                    aria-label={`Round ${stage}-${round}: ${KIND_LOOK[k].label}`}
                    onClick={() => setPicked({ stage, round })}
                    className={`flex size-9 cursor-pointer items-center justify-center rounded-lg font-display text-sm transition-transform duration-150 hover:-translate-y-0.5 sm:size-10 ${
                      KIND_LOOK[k].tile
                    } ${isPicked ? "ring-3 ring-ink ring-offset-2 ring-offset-surface" : ""}`}
                  >
                    {KIND_LOOK[k].letter}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <ul className="mt-4 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-sm text-ink-muted">
        {(Object.keys(KIND_LOOK) as Kind[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span aria-hidden="true" className={`flex size-5 items-center justify-center rounded font-display text-[10px] ${KIND_LOOK[k].tile}`}>
              {KIND_LOOK[k].letter}
            </span>
            {KIND_LOOK[k].label}
          </li>
        ))}
      </ul>
    </Stage>
  );
}
