"use client";

import { useState } from "react";
import { GoldTab } from "@/components/game/ShopPanel";
import rules from "@/data/rules.json";
import {
  MAX_ROUNDS,
  addRound,
  healthAfter,
  streakGold,
  streakOf,
  type FightResult,
  type StreakGold,
} from "@/lib/lessons/streaks";
import { Stage, StageButton } from "./Stage";

/** Made-up gold on the tab; it is not counted (the picture shows no gold amounts). */
const EXAMPLE_GOLD = 30;

const GOLD_WORDS: Record<StreakGold, string> = { none: "none", small: "small", bigger: "bigger", biggest: "biggest" };
const GOLD_STEPS: StreakGold[] = ["none", "small", "bigger", "biggest"];

function caption(results: FightResult[], health: number): string {
  const streak = streakOf(results);
  const gold = streakGold(streak.length);
  if (streak.kind === null) return "Add rounds with Win and Lose. Your streak shows next to your gold, as in the game.";
  if (streak.length === 1) {
    const broke = results.length > 1;
    return broke
      ? `The ${streak.kind === "win" ? "loss" : "win"} streak is broken. One result alone is not a streak, so no streak gold yet.`
      : "One result is not a streak yet. Add another of the same to start one.";
  }
  if (streak.kind === "win")
    return `A ${streak.length}-win streak: ${gold} streak gold, and your health stays at ${health}. Keep spending to stay the strongest.`;
  return `A ${streak.length}-loss streak: ${gold} streak gold, but health is down to ${health}. Plan when you will spend the gold to stop the losses.`;
}

/**
 * Recent rounds as win and loss markers, the streak drawn next to the gold
 * the way the game shows it, the streak gold as a size word (no amounts) and
 * health falling on losses. Example numbers; the lengths where the bonus
 * grows are made up too and change between sets.
 */
export function StreakTrack({ alt }: { alt: string }) {
  const [results, setResults] = useState<FightResult[]>([]);
  const streak = streakOf(results);
  const gold = streakGold(streak.length);
  const health = healthAfter(results, rules.startingHealth);
  const full = results.length >= MAX_ROUNDS;
  const lit = GOLD_STEPS.indexOf(gold);

  return (
    <Stage
      alt={alt}
      picture
      caption={caption(results, health)}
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
      <div className="rounded-control bg-game-deep/70 p-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <GoldTab gold={EXAMPLE_GOLD} streak={streak.length >= 2 ? streak.length : undefined} streakKind={streak.kind ?? "win"} spoken />
          <p className="m-0 text-sm font-bold text-ink tabular">
            Health <span className="font-display text-lg">{health}</span>
            <span className="block text-xs font-normal text-ink-muted">example numbers</span>
          </p>
        </div>

        <ol aria-label={`Rounds played: ${results.length} of ${MAX_ROUNDS}`} className="mt-4 grid list-none grid-cols-10 gap-1 p-0">
          {Array.from({ length: MAX_ROUNDS }, (_, i) => {
            const r = results[i];
            const inStreak = streak.length >= 2 && i >= results.length - streak.length && i < results.length;
            return (
              <li
                key={i}
                className={`flex aspect-square items-center justify-center rounded-sm text-xs font-extrabold ${
                  r === "win" ? "bg-correct-tint text-correct" : r === "loss" ? "bg-primary-tint text-primary" : "bg-game-navy text-ink-muted/50"
                } ${inStreak ? "animate-pop ring-2 ring-accent" : ""}`}
              >
                <span aria-hidden="true">{r === "win" ? "W" : r === "loss" ? "L" : i + 1}</span>
                <span className="sr-only">{r ? `Round ${i + 1}: ${r === "win" ? "win" : "loss"}` : `Round ${i + 1}: not played`}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-4">
          <p className="m-0 text-sm font-bold text-ink">
            Streak gold: <span className="text-accent">{GOLD_WORDS[gold]}</span>
          </p>
          <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-1">
            {GOLD_STEPS.map((step, i) => (
              <span
                key={step}
                className={`rounded-sm px-1 py-1 text-center text-[11px] font-bold transition-colors duration-200 ${
                  i === lit ? (lit === 0 ? "bg-raised text-ink ring-1 ring-line-strong" : "bg-accent text-on-accent") : i > 0 && i < lit ? "bg-accent-tint text-accent" : "bg-game-navy text-ink-muted"
                }`}
              >
                {GOLD_WORDS[step]}
              </span>
            ))}
          </div>
          <p className="mt-2 mb-0 text-xs text-ink-muted">Sizes only: the real amounts, and how long a streak must be, change between sets.</p>
        </div>
      </div>
    </Stage>
  );
}
