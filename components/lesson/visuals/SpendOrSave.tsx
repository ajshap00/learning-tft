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
  MOVE_WORDS,
  decide,
  whatWouldChange,
  type GoldAmount,
  type HealthBand,
  type Move,
  type Situation,
} from "@/lib/lessons/spend-or-save";
import type { UnitView } from "@/lib/sets/catalog";
import { Stage } from "./Stage";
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

const MOVE_TONE: Record<Move, string> = {
  hold: "bg-raised text-ink ring-line-strong",
  level: "bg-correct-tint text-correct ring-correct",
  roll: "bg-accent-tint text-accent ring-accent",
  "level-roll": "bg-primary-tint text-primary ring-primary",
};

/**
 * Set a made-up moment with a few controls (health band, pairs, a strong unit
 * waiting, gold, a long win streak) and see the suggested move from the
 * decision table in lib/lessons/spend-or-save.ts, its reason and the one
 * change that would flip it. Health shows as the game's own health tag, gold
 * on the gold tab, the bench with real units picked by data. Study material:
 * nothing reads a live game.
 */
export function SpendOrSave({ alt, units }: { alt: string; units: UnitView[] }) {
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
      picture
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
        <div className="grid w-full gap-3">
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
                hint: `under ${rules.maxInterestGold}`,
              },
              {
                id: "lot",
                text: "A lot",
                hint: `${rules.maxInterestGold} or more`,
              },
            ]}
            onPick={(gold: GoldAmount) => set({ gold })}
          />
          <div role="group" aria-label="Your bench and streak" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
      <div className="rounded-control bg-game-deep/70 p-3">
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
          <p className="m-0 text-xs font-bold text-ink-muted">Bench</p>
          <ul aria-label="Your bench" className="mt-1 flex min-h-14 list-none flex-wrap items-end gap-2 p-0">
            {cheap.map((u) =>
              (s.pairs ? [0, 1] : [0]).map((copy) => (
                <li key={`${u.id}-${copy}`} className="flex flex-col items-center">
                  <UnitPortrait unit={u} sizes="96px" edge className="size-11 rounded-sm" />
                  <span className="sr-only">{u.name}</span>
                </li>
              )),
            )}
            {s.unitReady && strong && (
              <li className="flex animate-pop flex-col items-center">
                <UnitPortrait unit={strong} sizes="96px" edge className="size-11 rounded-sm ring-offset-2 ring-offset-game-deep" />
                <span className="mt-0.5 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">ready</span>
                <span className="sr-only">{strong.name}, a strong unit waiting to go on the board</span>
              </li>
            )}
          </ul>
          <p className="mt-1 mb-0 text-xs text-ink-muted">
            {s.pairs ? `${cheap.length} pairs, each one copy short of an upgrade.` : "Single copies only, no pairs."}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-ink">Suggested move</span>
          <span key={move} className={`animate-pop rounded-control px-4 py-2 font-display text-2xl ring-2 ${MOVE_TONE[move]}`}>
            {MOVE_WORDS[move]}
          </span>
        </div>
        <p className="mt-3 mb-0 text-xs text-ink-muted">
          Example numbers. The health bands are a rule of thumb for learning, not a game rule: judge your health against the other players.
        </p>
      </div>
    </Stage>
  );
}
