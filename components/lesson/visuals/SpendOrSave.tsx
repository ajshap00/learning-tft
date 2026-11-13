"use client";

import { useState } from "react";
import { PlayerList } from "@/components/game/PlayerList";
import { GoldTab } from "@/components/game/ShopPanel";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { HEALTH_BANDS } from "@/config/quiz";
import rules from "@/data/rules.json";
import {
  HEALTH_BANDS_ORDER,
  HEALTH_WORDS,
  MOVES,
  MOVE_WORDS,
  decide,
  whatWouldChange,
  type GoldAmount,
  type HealthBand,
  type Situation,
} from "@/lib/lessons/spend-or-save";
import type { UnitView } from "@/lib/sets/catalog";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import { Scene, SceneLabel, Stage } from "./Stage";
import { Choice, Toggle } from "./Switches";

/** Made-up gold shown on the tab: below the top interest step, or above it. */
const EXAMPLE_GOLD: Record<GoldAmount, number> = {
  little: 18,
  lot: rules.maxInterestGold + 12,
};
/** Made-up length of the "long" win streak on the streak pill. */
const EXAMPLE_STREAK = 5;
const EXAMPLE_LEVEL = 6;

const BAND_HINT: Record<HealthBand, string> = {
  high: `about ${HEALTH_BANDS.high} or more`,
  medium: "in between",
  low: `about ${HEALTH_BANDS.low} or less`,
};


/**
 * Set a made-up moment with a few controls (health band, pairs, a strong unit
 * waiting, gold, a long win streak) and see the suggested move from the
 * decision table in lib/lessons/spend-or-save.ts, its reason and the one
 * change that would flip it. Health shows as the game's own health tag, gold
 * on the gold tab, the bench with a recommended board's units (lib/lessons/example-boards `boardUnits`). Study material:
 * nothing reads a live game.
 */
export function SpendOrSave({ alt, units, madeUp = false }: { alt: string; units: UnitView[]; madeUp?: boolean }) {
  const [s, setS] = useState<Situation>({
    health: "medium",
    pairs: true,
    unitReady: false,
    gold: "little",
    winStreak: false,
  });
  const set = (patch: Partial<Situation>) => setS((now) => ({ ...now, ...patch }));
  const { move, reason } = decide(s);
  const change = whatWouldChange(s);
  const health = HEALTH_BANDS.example[s.health];

  const cheap = units.filter((u) => u.cost <= 2).slice(0, 3);
  const strong = units.find((u) => u.cost >= 3 && !cheap.includes(u)) ?? units.find((u) => !cheap.includes(u));

  return (
    <Stage
      alt={alt}
      picture={boardLabel({ madeUp }, PICTURE_WHAT.madeUpMoment)}
      note="Example numbers. The health bands are a rule of thumb for learning, not a game rule: judge your health against the other players."
      caption={
        <>
          <span className="font-bold">Suggested: {MOVE_WORDS[move]}.</span> {reason}
          {change && (
            <span className="mt-1 block text-ink-muted">
              {change.text}, it would be {MOVE_WORDS[change.move]}.
            </span>
          )}
        </>
      }
      controls={
        <div className="grid w-full gap-4">
          <Choice
            label="Health"
            value={s.health}
            options={HEALTH_BANDS_ORDER.map((b) => ({
              id: b,
              text: HEALTH_WORDS[b],
              hint: BAND_HINT[b],
            }))}
            onPick={(health) => set({ health })}
          />
          <Choice
            label="Gold"
            value={s.gold}
            options={[
              {
                id: "little",
                text: "A little",
                hint: `${rules.maxInterestGold} or less`,
              },
              {
                id: "lot",
                text: "A lot",
                hint: `more than ${rules.maxInterestGold}`,
              },
            ]}
            onPick={(gold: GoldAmount) => set({ gold })}
          />
          <div role="group" aria-label="Your bench and streak" className="grid grid-cols-1 gap-2 min-[440px]:grid-cols-3">
            <Toggle on={s.pairs} onFlip={() => set({ pairs: !s.pairs })}>
              Several pairs
            </Toggle>
            <Toggle on={s.unitReady} onFlip={() => set({ unitReady: !s.unitReady })}>
              Strong unit waiting
            </Toggle>
            <Toggle on={s.winStreak} onFlip={() => set({ winStreak: !s.winStreak })}>
              Long win streak
            </Toggle>
          </div>
        </div>
      }
    >
      <Scene>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <GoldTab gold={EXAMPLE_GOLD[s.gold]} streak={s.winStreak ? EXAMPLE_STREAK : undefined} streakKind="win" spoken />
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-muted">{HEALTH_WORDS[s.health]} health</span>
            <PlayerList
              players={[
                {
                  name: "You",
                  health,
                  you: true,
                  level: EXAMPLE_LEVEL,
                  picture: null,
                  next: false,
                },
              ]}
            />
          </div>
        </div>

        <div className="mt-4">
          <SceneLabel>Bench</SceneLabel>
          <ul aria-label="Your bench" className="mt-1 flex min-h-14 list-none flex-wrap items-end gap-1.5 p-0 sm:gap-2">
            {cheap.map((u) =>
              (s.pairs ? [0, 1] : [0]).map((copy) => (
                <li key={`${u.id}-${copy}`} className="flex flex-col items-center">
                  <UnitPortrait unit={u} sizes="96px" edge className="size-10 rounded-sm sm:size-11" />
                  <span className="sr-only">{u.name}</span>
                </li>
              )),
            )}
            {s.unitReady && strong && (
              <li className="flex animate-pop flex-col items-center">
                <UnitPortrait unit={strong} sizes="96px" edge className="size-10 rounded-sm ring-offset-2 ring-offset-game-deep sm:size-11" />
                <span className="mt-0.5 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">ready</span>
                <span className="sr-only">{strong.name}, a strong unit waiting to go on the board</span>
              </li>
            )}
          </ul>
          <p className="mt-1 mb-0 text-xs text-ink-muted">
            {s.pairs ? `${cheap.length} pairs, each one copy short of an upgrade.` : "Single copies only, no pairs."}
          </p>
        </div>

        <div className="mt-4 border-t border-ink/10 pt-4">
          <span className="text-sm font-bold text-ink">Suggested move</span>
          {/* All four moves look the same; the suggested one is outlined and bold. No colour codes a move. */}
          <ul className="m-0 mt-2 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
            {MOVES.map((m) => {
              const on = m === move;
              return (
                <li
                  key={on ? `${m}-on` : m}
                  aria-current={on ? "true" : undefined}
                  className={`flex min-h-14 items-center justify-center rounded-control bg-raised px-3 py-2 text-center leading-tight font-display transition-[box-shadow,color] duration-150 motion-reduce:transition-none ${
                    on ? "animate-pop text-xl text-ink ring-2 ring-ink" : "text-base text-ink-muted ring-1 ring-line"
                  }`}
                >
                  {MOVE_WORDS[m]}
                  {on && <span className="sr-only"> (suggested)</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </Scene>
    </Stage>
  );
}
