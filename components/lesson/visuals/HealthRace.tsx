"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { PlayerList } from "@/components/game/PlayerList";
import rules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import { stageBaseDamage } from "@/lib/game/player-damage";
import { YOU, YOUR_FIGHT_SURVIVORS, knockedOutThisRound, playRound, raceHeadline, raceRound, startRace, type RaceState } from "@/lib/lessons/health-race";
import { Delta, TickNumber, flash } from "./Change";
import { Scene, Stage, StageButton } from "./Stage";

/** Each player's level at the start; everyone gains a level every two rounds (made up). */
const START_LEVELS = [4, 4, 3, 4, 3, 3, 4, 3];
const MAX_LEVEL = 9;

/** The why under the headline: the damage rule for your loss, or what a place means. */
function caption(state: RaceState): string {
  const top = rules.topPlacementCutoff;
  const you = state.players.find((p) => p.you)!;
  const rule = `A top ${top} finish counts as a good game; the last one standing is 1st.`;
  if (state.round === 0) return `This is the player list from the side of the game screen. Everyone starts with ${rules.startingHealth} health. ${rule}`;
  if (state.over) {
    return you.place === 1 ? `You finished 1st. ${rule}` : `You finished ${ordinal(you.place!)}${you.place! <= top ? `, in the top ${top}` : ""}. ${rule}`;
  }
  if (you.place !== null) return `You finished ${ordinal(you.place)}${you.place <= top ? `: a top ${top} finish, so a good game` : ""}. Places are handed out from the bottom.`;
  const lost = state.hits[YOU];
  const { name, stage } = raceRound(state.round);
  return lost
    ? `Your loss at ${name} cost the stage ${stage} base of ${stageBaseDamage(stage)} plus ${rules.playerDamagePerUnit} for each of the ${YOUR_FIGHT_SURVIVORS} enemy units left standing.`
    : `A win keeps your health. The players with a down arrow lost their fights this round.`;
}

/**
 * The game's player list for eight made-up players: tactician pictures,
 * health, level and the crossed swords on the player you fight next. Each
 * press plays a round: everyone who lost shows a pink down arrow with the
 * health lost, their health ticks down and their row flashes; your own row
 * says "You lost 13" or "You won"; rows slide to their new place as the
 * order changes; a knocked-out player greys out with their finishing place
 * and an "Out" stamp. A line over the list says what just happened and what
 * to press next. The fights are an example game; each loss costs what the
 * game's rule says (lib/game/player-damage).
 */
export function HealthRace({ alt, pictures = [] }: { alt: string; pictures?: (string | null)[] }) {
  const [state, setState] = useState(startRace);
  const youIn = state.players.some((p) => p.you && p.place === null);
  const out = new Set(knockedOutThisRound(state).map((p) => p.name));
  const listRef = useRef<HTMLDivElement>(null);
  const tops = useRef(new Map<string, number>());

  // Rows slide from where they were to their new place, and rows that lost health flash.
  useLayoutEffect(() => {
    const box = listRef.current;
    if (!box) return;
    const rows = Array.from(box.querySelectorAll<HTMLElement>("[data-player]"));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const origin = box.getBoundingClientRect().top;
    for (const row of rows) {
      const name = row.dataset.player!;
      const top = row.getBoundingClientRect().top - origin;
      const before = tops.current.get(name);
      if (!reduce && before !== undefined && before !== top && typeof row.animate === "function") {
        row.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      }
      tops.current.set(name, top);
      if (state.round > 0 && state.hits[name]) flash(row, "bad");
    }
  }, [state]);

  const rows = state.players.map((p, i) => {
    const hit = state.hits[p.name];
    let mark = null;
    if (p.place !== null && p.place > 1 && p.health <= rules.eliminatedAtHealth) {
      mark = (
        <span className={`rounded-sm px-1.5 py-0.5 text-xs leading-none font-extrabold text-on-accent ${out.has(p.name) ? "animate-pop" : ""} bg-retry`}>
          Out
        </span>
      );
    } else if (p.you && state.round > 0 && p.place === null) {
      mark = hit ? (
        <span key={state.round} className="inline-flex animate-pop items-center gap-1 rounded-full bg-primary-tint px-2 py-1 text-xs leading-none font-bold text-ink">
          You lost {hit}
        </span>
      ) : (
        <span key={state.round} className="inline-flex animate-pop items-center rounded-full bg-sunken px-2 py-1 text-xs leading-none font-bold text-ink-muted">
          You won
        </span>
      );
    } else if (hit) {
      mark = <Delta key={state.round} value={-hit} />;
    }
    return {
      name: p.name,
      health: p.health,
      you: p.you,
      level: Math.min(MAX_LEVEL, (START_LEVELS[i] ?? 3) + Math.floor(state.round / 2)),
      picture: pictures[i] ?? null,
      next: p.name === state.opponent,
      place: p.place,
      mark: mark ?? <span />,
      shown: <TickNumber value={p.health} />,
    };
  });

  return (
    <Stage
      alt={alt}
      picture
      caption={
        <>
          <span className="font-bold">{raceHeadline(state)}</span> {caption(state)}
        </>
      }
      note={`An example game: the fights are made up, but each loss costs what the game charges, the stage's base damage plus ${rules.playerDamagePerUnit} per enemy unit left standing.`}
      controls={
        <>
          {!state.over && youIn && (
            <>
              <StageButton onClick={() => setState(playRound(state, true))}>Win a fight</StageButton>
              <StageButton onClick={() => setState(playRound(state, false))}>Lose a fight</StageButton>
            </>
          )}
          {!state.over && !youIn && <StageButton onClick={() => setState(playRound(state, false))}>Next round</StageButton>}
          {state.round > 0 && (
            <StageButton tone="quiet" onClick={() => setState(startRace())}>
              Start again
            </StageButton>
          )}
        </>
      }
    >
      <Scene className="mx-auto max-w-md">
        <p aria-hidden="true" className="m-0 mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-ink/10 pb-2 text-sm">
          <span className="font-bold text-ink tabular">{state.round === 0 ? "Before 2-1" : `Round ${raceRound(state.round).name}`}</span>
          <span className="text-xs text-ink-muted tabular">{state.players.filter((p) => p.place === null).length} players left</span>
        </p>
        <div ref={listRef}>
          <PlayerList players={rows} />
        </div>
      </Scene>
    </Stage>
  );
}
