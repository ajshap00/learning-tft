"use client";

import { useState } from "react";
import { RoundIcon } from "@/components/game/icons";
import { StageBar } from "@/components/game/StageBar";
import rules from "@/data/rules.json";
import { stageRounds, type RoundKind, type StageRound } from "@/lib/game/stage-rounds";
import { Stage } from "./Stage";

const LABEL: Record<RoundKind, string> = {
  fight: "Fight a player",
  monster: "Monsters",
  carousel: "Carousel",
  augment: "Augment, then fight",
};

const DESCRIBE: Record<RoundKind, string> = {
  fight: "Your team fights another player's team on its own. Lose and you lose health.",
  monster: "Monsters fight your team. Beat them to collect gold and item parts.",
  carousel:
    "Everyone grabs one unit holding an item from a shared circle. Players with the lowest health pick first.",
  augment: "Pick one of three augments, a strong bonus for the rest of the game. Then the round's fight starts.",
};

const STAGE_ONE_ROUNDS = 4;
const STAGES = [1, 2, 3, 4, 5];

/** The rounds of a stage with `round` as the current one. Stage 1 opens with a carousel, then monsters. */
function roundsOf(stage: number, round: number): StageRound[] {
  if (stage > 1) return stageRounds(`${stage}-${round}`);
  return Array.from({ length: STAGE_ONE_ROUNDS }, (_, i) => ({
    name: `1-${i + 1}`,
    kind: i === 0 ? "carousel" : "monster",
    when: i + 1 < round ? "past" : i + 1 === round ? "now" : "next",
  }));
}

/**
 * The stage tracker from the top of the game screen: the stage-round number
 * and one icon per round (crossed swords for a fight, other glyphs for
 * monsters, the carousel and augments). Pick a stage, then tap a round icon
 * to see what happens in it.
 */
export function StageTimeline({ alt }: { alt: string }) {
  const [picked, setPicked] = useState({ stage: 2, round: rules.carouselRound });
  const rounds = roundsOf(picked.stage, picked.round);
  const kind = rounds.find((r) => r.when === "now")?.kind ?? "fight";

  return (
    <Stage
      alt={alt}
      picture
      caption={
        <>
          <strong className="font-bold">
            Round {picked.stage}-{picked.round}: {LABEL[kind]}.
          </strong>{" "}
          {DESCRIBE[kind]}
        </>
      }
      controls={
        <div role="group" aria-label="Stage" className="flex w-full gap-1.5">
          {STAGES.map((stage) => (
            <button
              key={stage}
              type="button"
              aria-pressed={picked.stage === stage}
              onClick={() => setPicked({ stage, round: 1 })}
              className={`flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center rounded-control font-display transition-colors duration-150 ${
                picked.stage === stage ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink hover:bg-raised"
              }`}
            >
              <span className="text-[10px] tracking-widest opacity-80">Stage</span>
              <span className="text-lg leading-none">{stage}</span>
            </button>
          ))}
        </div>
      }
    >
      <div className="flex justify-center rounded-control bg-game-deep/70 px-1 py-4">
        <StageBar
          stage={`${picked.stage}-${picked.round}`}
          rounds={rounds}
          seconds={null}
          clock={false}
          onPickRound={(round) => setPicked({ stage: picked.stage, round: Number(round.name.split("-")[1]) })}
          roundLabel={(round) => `Round ${round.name}: ${LABEL[round.kind]}`}
        />
      </div>
      <p className="mt-2 text-center text-xs text-ink-muted">Tap a round icon on the bar.</p>
      <ul className="mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-sm text-ink-muted">
        {(Object.keys(LABEL) as RoundKind[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-sm bg-game-navy text-ink">
              <RoundIcon kind={k} size={14} />
            </span>
            {LABEL[k]}
          </li>
        ))}
      </ul>
    </Stage>
  );
}
