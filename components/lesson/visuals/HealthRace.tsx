"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { SwordsIcon } from "@/components/game/icons";
import { MOTION, play } from "@/components/game/motion";
import { TacticianPicture } from "@/components/game/TacticianPicture";
import rules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import { stageBaseDamage } from "@/lib/game/player-damage";
import {
  YOU,
  YOUR_FIGHT_SURVIVORS,
  knockedOutThisRound,
  playRound,
  raceHeadline,
  raceRound,
  startRace,
  type RacePlayer,
  type RaceState,
} from "@/lib/lessons/health-race";
import { focusRegion } from "@/lib/lessons/focus-regions";
import { Delta, TickNumber, flash } from "./Change";
import { Scene, Stage, StageButton } from "./Stage";

/** Each player's level at the start; everyone gains a level every two rounds (made up). */
const START_LEVELS = [4, 4, 3, 4, 3, 3, 4, 3];
const MAX_LEVEL = 9;

/** The why under the headline: the damage rule for your loss, or what a place means. */
function caption(state: RaceState): string {
  const top = rules.topPlacementCutoff;
  const you = state.players.find((p) => p.you)!;
  const rule = `A top-${top} finish counts as a good game; the last one standing is 1st.`;
  if (state.round === 0) return `This is the player list from the side of the game screen. Everyone starts with ${rules.startingHealth} health. ${rule}`;
  if (state.over) {
    return you.place === 1 ? `You finished 1st. ${rule}` : `You finished ${ordinal(you.place!)}${you.place! <= top ? `, in the top ${top}` : ""}. ${rule}`;
  }
  if (you.place !== null) return `You finished ${ordinal(you.place)}${you.place <= top ? `: a top-${top} finish, so a good game` : ""}. Places are handed out from the bottom.`;
  const lost = state.hits[YOU];
  const { name, stage } = raceRound(state.round);
  return lost
    ? `Your loss at ${name} cost the stage ${stage} base of ${stageBaseDamage(stage)} plus ${rules.playerDamagePerUnit} for each of the ${YOUR_FIGHT_SURVIVORS} enemy units left standing.`
    : `A win keeps your health. The players with a down arrow lost their fights this round.`;
}

/** The rows in the game's order: players still in by health, then knocked-out players by place. */
function ordered(players: RacePlayer[]): RacePlayer[] {
  return [...players].sort((a, b) => {
    const outA = a.place != null && a.health <= rules.eliminatedAtHealth;
    const outB = b.place != null && b.health <= rules.eliminatedAtHealth;
    if (outA !== outB) return outA ? 1 : -1;
    return outA ? a.place! - b.place! : b.health - a.health;
  });
}

/**
 * The first lesson's player list for eight made-up players, drawn large enough
 * to read the cause and the effect of each round. Each row: place in the list,
 * the tactician picture with its level, the name, a health bar and the number.
 * Press Win a fight or Lose a fight to play a round: everyone who lost shows an
 * orange down arrow with the health lost, their bar shrinks (the lost part
 * shows in orange for a moment, then drains away), their number ticks down
 * and their row flashes; rows slide to their new place as the order changes;
 * a knocked-out player greys out with their finishing place. Above the list a
 * result line says what your fight did and works out your loss from the
 * game's rule (the stage's base damage plus 1 per enemy unit left standing,
 * lib/game/player-damage); the crossed swords mark the player you fight next.
 * The fights are an example game. Win a fight and Lose a fight sit at the top,
 * under the picture label and the round, so they are in view on load. A quiet
 * key under the list says how a round is named ("2-1": stage 2, round 1) and
 * what the small number on a picture is (the level). Parts a card can point
 * at: the player list, what your fight did and your own row.
 */
export function HealthRace({ alt, pictures = [] }: { alt: string; pictures?: (string | null)[] }) {
  const [state, setState] = useState(startRace);
  /** The player you fought in the round just played (to name who lost to you). */
  const [fought, setFought] = useState<string | null>(null);
  function round(win: boolean) {
    setFought(state.opponent);
    setState(playRound(state, win));
  }
  const youIn = state.players.some((p) => p.you && p.place === null);
  const out = new Set(knockedOutThisRound(state).map((p) => p.name));
  const listRef = useRef<HTMLOListElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const tops = useRef(new Map<string, number>());

  // Rows slide from where they were to their new place, rows that lost health flash, and the result line fades up.
  useLayoutEffect(() => {
    const box = listRef.current;
    if (!box) return;
    const rows = Array.from(box.querySelectorAll<HTMLElement>("[data-player]"));
    const origin = box.getBoundingClientRect().top;
    for (const row of rows) {
      const name = row.dataset.player!;
      const top = row.getBoundingClientRect().top - origin;
      const before = tops.current.get(name);
      if (before !== undefined && before !== top) {
        play(row, [{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { speed: "move", id: "health-row" });
      }
      tops.current.set(name, top);
      if (state.round > 0 && state.hits[name]) flash(row, "bad");
    }
    for (const bar of Array.from(box.querySelectorAll<HTMLElement>("[data-drain]"))) {
      const [from, to] = bar.dataset.drain!.split(" ").map(Number);
      play(bar, [{ scale: `${from} 1` }, { scale: `${from} 1`, offset: 0.4 }, { scale: `${to} 1` }], { ms: MOTION.move + 360, id: "health-drain" });
    }
    if (state.round > 0) play(resultRef.current, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { id: "health-result" });
  }, [state]);

  const you = state.players.find((p) => p.you)!;
  const lost = state.hits[YOU];
  const { name: roundName, stage } = raceRound(state.round);
  // The key's example: the first round the race plays ("2-1"), named the way the label names every round.
  const firstRound = raceRound(1);
  const opponentHit = state.round > 0 && !lost && fought && state.hits[fought] ? ([fought, state.hits[fought]] as const) : undefined;

  return (
    <Stage
      alt={alt}
      picture
      labelAside={
        // The round, on the label's line: the cause comes before the list shows the effect.
        <p aria-hidden="true" className="m-0 text-sm font-bold text-ink tabular">
          {state.round === 0 ? `Before ${firstRound.name}` : `Round ${roundName}`}
          <span className="font-normal text-ink-muted"> · {state.players.filter((p) => p.place === null).length} players left</span>
        </p>
      }
      controlsFirst
      caption={
        <>
          <span className="font-bold">{raceHeadline(state)}</span> {caption(state)}
        </>
      }
      note={`An example game: the fights are made up, but each loss costs what the game charges, the stage's base damage plus ${rules.playerDamagePerUnit} per enemy unit left standing.`}
      controls={
        <>
          {!state.over && youIn && (
            <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex-1">
              <StageButton onClick={() => round(true)}>Win a fight</StageButton>
              <StageButton onClick={() => round(false)}>Lose a fight</StageButton>
            </div>
          )}
          {!state.over && !youIn && <StageButton onClick={() => round(false)}>Next round</StageButton>}
          {state.round > 0 && (
            <StageButton
              tone="quiet"
              onClick={() => {
                setFought(null);
                setState(startRace());
              }}
            >
              Start again
            </StageButton>
          )}
        </>
      }
    >
      <Scene className="px-2 sm:px-3">
        {/* What your fight just did: the cause, before the list shows the effect. */}
        <div ref={resultRef} {...focusRegion("result")} className="mb-2 min-h-11 border-b border-ink/10 px-1 pb-2">
          {state.round === 0 ? (
            <p className="m-0 text-sm leading-snug text-ink-muted">Everyone starts on {rules.startingHealth} health. Play a round to see who loses some.</p>
          ) : you.place !== null && !out.has(YOU) ? (
            <p className="m-0 text-sm leading-snug text-ink-muted">You are knocked out. The others keep fighting until one is left.</p>
          ) : lost ? (
            <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug">
              <span className="rounded-full bg-retry-tint px-2.5 py-1 font-bold text-retry">You lost {lost}</span>
              <span className="tabular text-ink">
                = <strong>{stageBaseDamage(stage)}</strong> stage {stage} base + <strong>{YOUR_FIGHT_SURVIVORS}</strong> enemy units left × {rules.playerDamagePerUnit}
              </span>
            </p>
          ) : (
            <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug">
              <span className="rounded-full bg-correct-tint px-2.5 py-1 font-bold text-correct">You won</span>
              <span className="text-ink">
                Your health stays at <strong className="tabular">{you.health}</strong>
                {opponentHit ? (
                  <>
                    ; {opponentHit[0]} lost <strong className="tabular">{opponentHit[1]}</strong> to you
                  </>
                ) : null}
                .
              </span>
            </p>
          )}
        </div>

        <ol ref={listRef} {...focusRegion("list")} className="m-0 grid list-none gap-1 rounded-control p-0">
          {ordered(state.players).map((p, row) => {
            const i = state.players.findIndex((x) => x.name === p.name);
            const hit = state.hits[p.name];
            const isOut = p.place !== null && p.place > 1 && p.health <= rules.eliminatedAtHealth;
            const winner = p.place === 1;
            const level = Math.min(MAX_LEVEL, (START_LEVELS[i] ?? 3) + Math.floor(state.round / 2));
            const next = p.name === state.opponent;
            const share = Math.max(0, p.health) / rules.startingHealth;
            const before = hit ? Math.min(1, (p.health + hit) / rules.startingHealth) : share;
            return (
              <li
                key={p.name}
                data-player={p.name}
                {...(p.you ? focusRegion("you") : {})}
                className={`grid min-h-11 grid-cols-[1.25rem_auto_minmax(0,1fr)_2.5rem_2.75rem] items-center gap-x-2 rounded-control px-1.5 py-1 sm:gap-x-3 sm:px-2 ${
                  p.you ? "bg-ink/[0.07] ring-1 ring-accent/60" : ""
                } ${isOut ? "opacity-55" : ""}`}
              >
                <span className="text-right text-xs font-bold text-ink-muted tabular">{isOut || winner ? "" : row + 1}</span>
                <span className="relative size-8 shrink-0 sm:size-9">
                  <span className={`relative block size-full overflow-hidden rounded-full bg-game-slate ring-2 ${isOut ? "ring-game-slate" : p.you ? "ring-game-trim" : "ring-game-ring"}`}>
                    <TacticianPicture src={pictures[i] ?? null} sizes="36px" grey={isOut} />
                  </span>
                  <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full game-button text-[0.65rem] leading-none font-bold text-ink ring-1 ring-game-trim/60 tabular">
                    {level}
                    <span className="sr-only">, level {level}</span>
                  </span>
                </span>
                {/* Name and notes on one line, the health bar under them across the row. */}
                <span className="flex min-w-0 flex-col gap-1 leading-tight">
                  <span className="flex min-w-0 items-baseline gap-x-2">
                    <span className={`truncate text-sm font-bold ${p.you ? "text-accent" : "text-ink"} ${isOut ? "line-through" : ""}`}>{p.name}</span>
                    {next && (
                      <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                        <SwordsIcon size={11} />
                        <span className="sr-only sm:not-sr-only">Your next fight</span>
                      </span>
                    )}
                    {isOut && <span className="shrink-0 text-xs text-ink-muted">Out · {ordinal(p.place!)}</span>}
                    {winner && <span className="shrink-0 text-xs font-bold text-accent">1st place</span>}
                  </span>
                  {/* The bar: the lost part shows in orange for a moment, then drains after the health. */}
                  <span className="relative h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                    <span
                      key={`ghost-${state.round}`}
                      className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-retry"
                      style={{ scale: `${share} 1` }}
                      data-drain={hit ? `${before} ${share}` : undefined}
                    />
                    <span
                      className={`absolute inset-y-0 left-0 w-full origin-left rounded-full transition-[scale] duration-300 ease-snap ${
                        winner ? "bg-accent" : p.you ? "bg-game-trim" : "bg-correct"
                      }`}
                      style={{ scale: `${share} 1` }}
                    />
                  </span>
                </span>
                <span className="text-right font-display text-base leading-none text-ink tabular sm:text-lg">
                  {isOut ? "0" : <TickNumber value={p.health} />}
                  <span className="sr-only"> health</span>
                </span>
                <span className="flex justify-start">
                  {hit ? <Delta key={state.round} value={-hit} spoken="health lost" className="text-sm" /> : null}
                  {isOut && out.has(p.name) && (
                    <span className="animate-pop rounded-sm bg-retry px-1.5 py-0.5 text-xs leading-none font-extrabold text-on-accent">Out</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {/* A quiet key for the two marks a beginner has not met yet: the round's name and the level badge. */}
        <p className="m-0 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/10 px-1 pt-2 text-xs leading-snug text-ink-muted">
          <span>
            <strong className="font-bold text-ink tabular">{firstRound.name}</strong> means stage {firstRound.stage}, round {firstRound.name.split("-")[1]}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="flex size-4 items-center justify-center rounded-full game-button text-[0.65rem] leading-none font-bold text-ink ring-1 ring-game-trim/60 tabular"
            >
              4
            </span>
            The small number on a picture is that player&apos;s level, which sets how many of their units can fight
          </span>
        </p>
      </Scene>
    </Stage>
  );
}
