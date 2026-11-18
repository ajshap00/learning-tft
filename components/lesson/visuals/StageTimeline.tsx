"use client";

import { useState } from "react";
import { RoundIcon } from "@/components/game/icons";
import { StageBar } from "@/components/game/StageBar";
import rules from "@/data/rules.json";
import { stageRounds, type RoundKind } from "@/lib/game/stage-rounds";
import { WALK_STAGES, WALK_START, isFirst, isLast, roundsInStage, stepRound, stepStage, type StagePosition } from "@/lib/lessons/stage-walk";
import { ArrowLeftIcon, ArrowRightIcon } from "../icons";
import { Scene, Stage, StageButton } from "./Stage";

const LABEL: Record<RoundKind, string> = {
  fight: "Fight a player",
  monster: "Monsters",
  carousel: "Carousel",
  augment: "Augment, then fight",
  encounter: "Opening encounter",
};

const DESCRIBE: Record<RoundKind, string> = {
  fight: "Your team fights another player's team, and the fight plays out by itself. Lose and you lose health.",
  monster: "Monsters fight your team. Beat them to collect gold and components, the pieces items are made from.",
  carousel: `Everyone takes one pick from a shared circle in the middle of the map. The players with the least health pick first, ${rules.carouselPickGroup} at a time.`,
  augment: "Pick one of three augments, a strong bonus for the rest of the game. Then the round's fight starts.",
  encounter: "Most games open with an encounter, a random event that sets up something special for that game. There is no carousel in stage 1.",
};

/**
 * The stage tracker from the top of the game screen: the stage-round number
 * and one icon per round (crossed swords for a fight, other glyphs for the
 * opening encounter, monsters, the carousel and augments). Next round walks
 * through the game one round at a time from 1-1 (carrying on into the next
 * stage after a stage's last round), Back steps back, and the separate stage
 * buttons jump to round 1 of the next or previous stage. The round icons are
 * buttons too. The caption says what happens in the round on screen.
 */
export function StageTimeline({ alt }: { alt: string }) {
  const [at, setAt] = useState<StagePosition>(WALK_START);
  const rounds = stageRounds(`${at.stage}-${at.round}`);
  const kind = rounds.find((r) => r.when === "now")?.kind ?? "fight";
  const end = isLast(at);

  return (
    <Stage
      alt={alt}
      picture
      caption={
        <>
          <strong className="font-bold">
            Round {at.stage}-{at.round}: {LABEL[kind]}.
          </strong>{" "}
          {DESCRIBE[kind]}
        </>
      }
      controls={
        <div className="grid w-full gap-2">
          <div className="grid grid-cols-2 gap-2">
            <StageButton tone="quiet" onClick={() => setAt(stepRound(at, -1))} disabled={isFirst(at)}>
              <ArrowLeftIcon size={18} />
              Back
            </StageButton>
            {end ? (
              <StageButton onClick={() => setAt(WALK_START)}>Start again</StageButton>
            ) : (
              <StageButton onClick={() => setAt(stepRound(at, 1))}>
                Next round
                <ArrowRightIcon size={18} />
              </StageButton>
            )}
          </div>
          <div role="group" aria-label="Jump a whole stage" className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAt(stepStage(at, -1))} disabled={at.stage === 1} className={STAGE_JUMP}>
              <ArrowLeftIcon size={16} />
              Previous stage
            </button>
            <button type="button" onClick={() => setAt(stepStage(at, 1))} disabled={at.stage === WALK_STAGES} className={STAGE_JUMP}>
              Next stage
              <ArrowRightIcon size={16} />
            </button>
          </div>
        </div>
      }
    >
      <Scene className="px-1 sm:px-2">
        <p className="m-0 mb-3 text-center text-small font-bold text-ink tabular">
          Stage {at.stage}, round {at.round} of {roundsInStage(at.stage)}
        </p>
        <div className="flex justify-center">
          <StageBar
            stage={`${at.stage}-${at.round}`}
            rounds={rounds}
            clock={false}
          />
        </div>
      </Scene>
      {/* The stage's rounds as 44px buttons under the bar (the bar's own icons are too small to press). */}
      <div role="group" aria-label={`Rounds in stage ${at.stage}`} className="mt-2 flex flex-wrap justify-center gap-1">
        {rounds.map((round) => {
          const now = round.when === "now";
          return (
            <button
              key={round.name}
              type="button"
              aria-pressed={now}
              aria-label={`Round ${round.name}: ${LABEL[round.kind]}`}
              onClick={() => setAt({ stage: at.stage, round: Number(round.name.split("-")[1]) })}
              className={`flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center rounded-control px-1.5 text-xs font-bold tabular transition-[background-color,color,translate] duration-fast ease-snap active:translate-y-0.5 ${
                now ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink-muted hover:bg-raised hover:text-ink"
              }`}
            >
              <RoundIcon kind={round.kind} size={14} />
              {round.name}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-small text-ink-muted">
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

/** The stage jumps: smaller and outlined, so they read apart from Back and Next round. */
const STAGE_JUMP =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-control px-2 text-small font-bold whitespace-nowrap text-ink ring-1 ring-line-strong transition-[color,background-color,translate] duration-fast ease-snap hover:bg-raised active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40";
