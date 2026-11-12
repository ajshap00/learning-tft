"use client";

import { useState } from "react";
import { PlayerList } from "@/components/game/PlayerList";
import rules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import { YOUR_FIGHT_SURVIVORS, playRound, raceRound, startRace, type RaceState } from "@/lib/lessons/health-race";
import { stageBaseDamage } from "@/lib/game/player-damage";
import { Scene, Stage, StageButton } from "./Stage";

/** Each player's level at the start; everyone gains a level every two rounds (made up). */
const START_LEVELS = [4, 4, 3, 4, 3, 3, 4, 3];
const MAX_LEVEL = 9;

function caption(state: RaceState): string {
  const top = rules.topPlacementCutoff;
  const you = state.players.find((p) => p.you)!;
  const rule = `Top ${top} counts as a win; the last one standing is 1st.`;
  if (state.round === 0)
    return `This is the player list from the side of the game screen. Everyone starts with ${rules.startingHealth} health. Lose a fight and your health drops. ${rule}`;
  if (state.over) {
    const winner = state.players.find((p) => p.place === 1)!;
    return you.place === 1
      ? `You are the last one standing: 1st place. ${rule}`
      : `${winner.name} is the last one standing and finishes 1st. You finished ${ordinal(you.place!)}${
          you.place! <= top ? `, a top ${top}: a win` : ""
        }.`;
  }
  if (you.place !== null)
    return `You hit 0 health and are knocked out ${ordinal(you.place)}${
      you.place <= top ? `: a top ${top} finish, so a win` : ""
    }. The others play on until one is left.`;
  const fallen = state.players.filter((p) => p.place !== null && state.hits[p.name] !== undefined);
  if (fallen.length > 0)
    return `${fallen.map((p) => `${p.name} hit 0 and finished ${ordinal(p.place!)}`).join("; ")}. Places are handed out from the bottom. ${rule}`;
  const lost = state.hits[you.name];
  return lost
    ? `You lost your fight at ${raceRound(state.round).name}: ${lost} health, the stage ${raceRound(state.round).stage} base of ${stageBaseDamage(raceRound(state.round).stage)} plus ${rules.playerDamagePerUnit} for each of the ${YOUR_FIGHT_SURVIVORS} enemy units left standing.`
    : `You won your fight, so you kept your health. The red numbers show who lost health this round.`;
}

/**
 * The game's player list for eight made-up players: tactician pictures,
 * health, level and the crossed swords on the player you fight next. The
 * player wins or loses their own fight each round; a player at 0 health is
 * knocked out and greys out with their finishing place. The fights are an
 * example game; each loss costs what the game's rule says (lib/game/player-damage).
 */
export function HealthRace({ alt, pictures = [] }: { alt: string; pictures?: (string | null)[] }) {
  const [state, setState] = useState(startRace);
  const youIn = state.players.some((p) => p.you && p.place === null);
  const rows = state.players.map((p, i) => ({
    name: p.name,
    health: p.health,
    you: p.you,
    level: Math.min(MAX_LEVEL, (START_LEVELS[i] ?? 3) + Math.floor(state.round / 2)),
    picture: pictures[i] ?? null,
    next: p.name === state.opponent,
    place: p.place,
    hit: state.hits[p.name],
  }));

  return (
    <Stage
      alt={alt}
      picture
      caption={caption(state)}
      note={`An example game: the fights are made up, but each loss costs what the game charges, the stage's base damage plus ${rules.playerDamagePerUnit} per enemy unit left standing.`}
      controls={
        <>
          {!state.over && youIn && (
            <>
              <StageButton tone="quiet" onClick={() => setState(playRound(state, true))}>
                Win a fight
              </StageButton>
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
        <div className="flex items-start justify-between gap-3">
        <p className="m-0 text-sm font-bold text-ink tabular">
          {state.round === 0 ? "Before 2-1" : `Round ${raceRound(state.round).name}`}
          <span className="block text-xs font-normal text-ink-muted">{state.players.filter((p) => p.place === null).length} players left</span>
        </p>
        <PlayerList players={rows} />
        </div>
      </Scene>
    </Stage>
  );
}
