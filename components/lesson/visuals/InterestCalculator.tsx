"use client";

import { useId, useState } from "react";
import { GoldTab } from "@/components/game/ShopPanel";
import rules from "@/data/rules.json";
import { interestFor } from "@/lib/quizzes/makers";
import { CoinIcon } from "../icons";
import { Delta, useChange } from "./Change";
import { Scene, Stage } from "./Stage";

/** A small pile of coins, one per interest step, like the piles beside your board in the game. */
function CoinPile({ lit }: { lit: boolean }) {
  return (
    <span
      className={`relative block h-6 w-8 transition-[filter,opacity,transform] duration-300 ${
        lit ? "scale-100" : "scale-90 opacity-35 grayscale"
      }`}
    >
      <CoinIcon size={16} className="absolute bottom-0 left-0" />
      <CoinIcon size={16} className="absolute right-0 bottom-0" />
      <CoinIcon size={16} className="absolute top-0 left-2" />
    </span>
  );
}

/**
 * Gold as the game shows it: the coin and number on the gold tab above the
 * shop, and a coin pile for every step of interest at the side of the board
 * (lit when earned). Drag the gold you hold and watch interest and next
 * round's income change. Interest maths from data/rules.json.
 */
export function InterestCalculator({ alt }: { alt: string }) {
  const id = useId();
  const [gold, setGold] = useState(12);
  const interest = interestFor(gold, rules);
  const income = rules.baseIncome + interest;
  const interestChange = useChange(interest);
  const max = rules.maxInterestGold + 30;

  return (
    <Stage
      alt={alt}
      picture
      caption={
        gold >= rules.maxInterestGold
          ? `At ${rules.maxInterestGold} gold or more you get the most interest, +${rules.maxInterest}. Gold above ${rules.maxInterestGold} earns nothing extra.`
          : `${gold} gold holds ${Math.floor(gold / rules.interestPerGold)} full ${rules.interestPerGold}s, so interest is +${interest}. Save ${
              rules.interestPerGold - (gold % rules.interestPerGold)
            } more for the next +${rules.interestPerStep}.`
      }
    >
      <Scene className="flex items-stretch gap-4">
        <div className="flex flex-col-reverse items-center justify-start gap-1 rounded-sm bg-game-navy/80 px-1.5 py-2" role="img" aria-label={`${interest} of ${rules.maxInterest} interest piles lit`}>
          {Array.from({ length: rules.maxInterest }, (_, i) => (
            <CoinPile key={i} lit={i < interest} />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <p className="m-0 text-xs font-bold text-ink-muted">Interest piles: one for every {rules.interestPerGold} gold held, up to {rules.maxInterest}.</p>
          <div className="flex justify-center">
            <GoldTab gold={gold} spoken />
          </div>
          <p className="m-0 flex flex-wrap items-center justify-center gap-x-1.5 rounded-sm bg-game-navy px-2 py-1.5 text-sm font-bold text-ink">
            Next round
            <span className="flex items-center gap-1 tabular">
              <CoinIcon size={12} />
              {rules.baseIncome}
            </span>
            base +
            <span className="flex items-center gap-1 text-accent tabular">
              <CoinIcon size={12} />
              {interest}
            </span>
            interest =
            <span className="font-display text-lg text-accent tabular">{income}</span>
            <Delta key={interestChange.count} value={interestChange.delta} />
          </p>
        </div>
      </Scene>

      <label htmlFor={id} className="mt-4 block text-sm font-bold text-ink-muted">
        Gold you are holding
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={gold}
        onChange={(e) => setGold(Number(e.target.value))}
        className="mt-2 h-3 w-full cursor-pointer accent-[var(--color-accent)]"
      />
      <div aria-hidden="true" className="relative mt-1 h-5 text-xs text-ink-muted">
        {Array.from({ length: rules.maxInterest + 1 }, (_, i) => i * rules.interestPerGold).map((mark) => (
          <span key={mark} className="absolute -translate-x-1/2 tabular" style={{ left: `${(mark / max) * 100}%` }}>
            {mark}
          </span>
        ))}
      </div>
    </Stage>
  );
}
