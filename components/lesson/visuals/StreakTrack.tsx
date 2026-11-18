"use client";

import { useState } from "react";
import { GoldTab } from "@/components/game/ShopPanel";
import { HEALTH_BANDS } from "@/config/quiz";
import rules from "@/data/rules.json";
import { getLevelling } from "@/lib/levelling";
import { MAX_ROUNDS, STREAK_STEPS, addRound, healthAfter, stepLengths, streakGold, streakOf, type FightResult } from "@/lib/lessons/streaks";
import { Delta, TickNumber, useChange } from "./Change";
import { Scene, Stage, StageButton } from "./Stage";

/** When a loss streak usually ends with spending: the levelling guide's level 8 round on a loss streak (spending rule 5). */
const LOSS_STREAK_SPEND = getLevelling().normal.find((row) => row.level === 8)?.losing;

/** Made-up gold on the tab; it is not counted. */
const EXAMPLE_GOLD = 30;

const goldText = (gold: number) => (gold > 0 ? `+${gold} gold a round` : "none");

function caption(results: FightResult[], health: number): string {
  const streak = streakOf(results);
  const gold = streakGold(streak.length);
  if (streak.kind === null) return "Add rounds with Win and Lose. Your streak shows next to your gold, as in the game.";
  const first = STREAK_STEPS[0].from;
  if (streak.length === 1 && results.length > 1)
    return `The ${streak.kind === "win" ? "loss" : "win"} streak is broken. Streak gold starts at ${first} in a row, so none for now.`;
  if (gold === 0) {
    const more = first - streak.length;
    return `${streak.length === 1 ? "One result" : `${streak.length} in a row`}: no streak gold yet. ${more} more of the same and it starts paying.`;
  }
  if (streak.kind === "win")
    return `A ${streak.length}-win streak: +${gold} gold a round, and your health stays at ${health}. Level on time. On a long streak, a roll or two can help when valuable pairs could finish and keep you winning.`;
  if (health <= HEALTH_BANDS.low)
    return `A ${streak.length}-loss streak: +${gold} gold a round, but health is down to ${health}. Your health is low: spend now to stop the losses.`;
  return `A ${streak.length}-loss streak: +${gold} gold a round, but health is down to ${health}. Keep the streak gold while your health allows, and spend to stop the losses${LOSS_STREAK_SPEND ? ` around ${LOSS_STREAK_SPEND}` : ""}, sooner if health drops.`;
}

/**
 * Recent rounds as win and loss markers, the streak drawn next to the gold
 * the way the game shows it, the streak gold it pays (the real steps from
 * data/rules.json) and health falling on losses (example numbers).
 */
export function StreakTrack({ alt }: { alt: string }) {
  const [results, setResults] = useState<FightResult[]>([]);
  const streak = streakOf(results);
  const gold = streakGold(streak.length);
  const health = healthAfter(results, rules.startingHealth);
  const full = results.length >= MAX_ROUNDS;
  const lit = STREAK_STEPS.findLastIndex((step) => streak.length >= step.from);
  const healthChange = useChange(health);

  return (
    <Stage
      alt={alt}
      picture
      caption={caption(results, health)}
      note="Streak gold as this set pays it, the same for wins and losses. Health numbers are examples."
      controls={
        <>
          {!full && (
            <>
              <StageButton onClick={() => setResults(addRound(results, "win"))}>Win</StageButton>
              <StageButton onClick={() => setResults(addRound(results, "loss"))}>Lose</StageButton>
            </>
          )}
          {results.length > 0 && (
            <StageButton tone="quiet" onClick={() => setResults([])}>
              Start again
            </StageButton>
          )}
        </>
      }
    >
      <Scene>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <GoldTab gold={EXAMPLE_GOLD} streak={streak.length >= 2 ? streak.length : undefined} streakKind={streak.kind ?? "win"} spoken />
          <p className="m-0 text-right text-small font-bold text-ink tabular">
            <span className="inline-flex items-center gap-1.5">
              {healthChange.delta < 0 && <Delta key={healthChange.count} value={healthChange.delta} />}
              Health <TickNumber value={health} className="font-display text-lg" />
            </span>
            <span className="block text-xs font-normal text-ink-muted">example numbers</span>
          </p>
        </div>
        <p className="m-0 mt-3 text-xs font-bold text-ink-muted tabular">
          {results.length === 0 ? "No rounds yet" : `Round ${results.length} of ${MAX_ROUNDS}`}
        </p>

        <ol aria-label={`Rounds played: ${results.length} of ${MAX_ROUNDS}`} className="mt-1.5 grid list-none grid-cols-10 gap-1 p-0">
          {Array.from({ length: MAX_ROUNDS }, (_, i) => {
            const r = results[i];
            const inStreak = streak.length >= 2 && i >= results.length - streak.length && i < results.length;
            return (
              <li
                key={r ? `${i}-${r}` : i}
                className={`flex aspect-square items-center justify-center rounded-sm text-xs font-extrabold ${r ? "animate-pop" : ""} ${
                  r === "win" ? "bg-correct-tint text-correct" : r === "loss" ? "bg-retry-tint text-retry" : "bg-game-navy text-ink-muted/50"
                } ${inStreak ? "animate-pop ring-2 ring-accent" : ""}`}
              >
                <span aria-hidden="true">{r === "win" ? "W" : r === "loss" ? "L" : i + 1}</span>
                <span className="sr-only">{r ? `Round ${i + 1}: ${r === "win" ? "win" : "loss"}` : `Round ${i + 1}: not played`}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-4">
          <p className="m-0 text-small font-bold text-ink">
            Streak gold: <span className="text-accent">{goldText(gold)}</span>
          </p>
          <div aria-hidden="true" className="mt-2 grid grid-cols-3 gap-1">
            {STREAK_STEPS.map((step, i) => (
              <span
                key={step.from}
                className={`flex flex-col items-center rounded-sm px-1 py-1.5 text-center text-xs leading-tight font-bold transition-colors duration-base ${
                  i === lit ? "bg-accent text-on-accent" : i < lit ? "bg-accent-tint text-accent" : "bg-game-navy text-ink-muted"
                }`}
              >
                <span>{stepLengths(i)}</span>
                <span className="text-small tabular">+{step.gold} gold</span>
              </span>
            ))}
          </div>
        </div>
      </Scene>
    </Stage>
  );
}
