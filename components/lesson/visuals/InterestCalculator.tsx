"use client";

import { useId, useState } from "react";
import { GoldTab } from "@/components/game/ShopPanel";
import rules from "@/data/rules.json";
import { interestFor } from "@/lib/quizzes/makers";
import { CoinIcon } from "../icons";
import { Delta, useChange } from "./Change";
import { Scene, Stage, StageButton } from "./Stage";

/** A small pile of coins, one per interest step, like the piles beside your board in the game. */
function CoinPile({ lit }: { lit: boolean }) {
  return (
    <span
      className={`relative block h-6 w-8 transition-[filter,opacity,scale] duration-slow ease-snap ${
        lit ? "scale-100" : "scale-90 opacity-35 grayscale"
      }`}
    >
      <CoinIcon size={16} className="absolute bottom-0 left-0" />
      <CoinIcon size={16} className="absolute right-0 bottom-0" />
      <CoinIcon size={16} className="absolute top-0 left-2" />
    </span>
  );
}

/** "1 full 10", "3 full 10s", "no full 10s": how many whole interest steps the gold holds. */
function fullTens(gold: number): string {
  const steps = Math.floor(gold / rules.interestPerGold);
  return `${steps === 0 ? "no" : steps} full ${rules.interestPerGold}${steps === 1 ? "" : "s"}`;
}

/**
 * Gold as the game shows it: the coin and number on the gold tab above the
 * shop, and a coin pile for every step of interest at the side of the board
 * (lit when earned). Drag the gold you hold and watch interest and next
 * round's income change, or make a choice and see the gold move: Reroll
 * spends the reroll cost, End the round adds the round's income (base plus
 * interest), so saving visibly grows the next income. Interest maths from
 * data/rules.json.
 */
export function InterestCalculator({ alt }: { alt: string }) {
  const id = useId();
  const [gold, setGold] = useState(12);
  const interest = interestFor(gold, rules);
  const income = rules.baseIncome + interest;
  const interestChange = useChange(interest);
  // The track ends one step past the most interest, so its last mark sits at its end.
  const max = rules.maxInterestGold + rules.interestPerGold;
  /** The last choice, said under the controls: what it did to the gold. */
  const [said, setSaid] = useState<{ key: number; text: string } | null>(null);

  function reroll() {
    if (gold < rules.rerollCost) return;
    setGold(gold - rules.rerollCost);
    setSaid((p) => ({ key: (p?.key ?? 0) + 1, text: `Rerolled: ${rules.rerollCost} gold spent.` }));
  }
  function endRound() {
    const to = Math.min(max, gold + income);
    setGold(to);
    setSaid((p) => ({ key: (p?.key ?? 0) + 1, text: `Round over: +${rules.baseIncome} base and +${interest} interest.` }));
  }

  return (
    <Stage
      alt={alt}
      controls={
        <>
          <StageButton onClick={reroll} disabled={gold < rules.rerollCost}>
            Reroll (−{rules.rerollCost} gold)
          </StageButton>
          <StageButton onClick={endRound} disabled={gold >= max}>
            End the round (+{income})
          </StageButton>
          {said && (
            <span key={said.key} aria-hidden="true" className="animate-rise text-small text-ink-muted">
              {said.text}
            </span>
          )}
        </>
      }
      picture
      caption={
        gold >= rules.maxInterestGold
          ? `At ${rules.maxInterestGold} gold or more you get the most interest, +${rules.maxInterest}. Gold above ${rules.maxInterestGold} earns no extra interest, but it still pays for leveling and your big roll.`
          : `${gold} gold = ${fullTens(gold)}, so +${interest} interest. Another ${
              rules.interestPerGold - (gold % rules.interestPerGold)
            } gold reaches the next +${rules.interestPerStep}.`
      }
    >
      <Scene className="flex items-stretch gap-4">
        <div className="flex flex-col-reverse items-center justify-start gap-1 rounded-sm bg-game-navy/80 px-1.5 py-2" role="img" aria-label={`${interest} of ${rules.maxInterest} interest piles lit`}>
          {Array.from({ length: rules.maxInterest }, (_, i) => (
            <CoinPile key={i} lit={i < interest} />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <p className="m-0 text-small font-bold text-ink-muted">Interest piles: one for every {rules.interestPerGold} gold held, up to {rules.maxInterest}.</p>
          <div className="flex justify-center">
            <GoldTab gold={gold} spoken floats />
          </div>
          <p className="m-0 flex flex-wrap items-center justify-center gap-x-1.5 rounded-sm bg-game-navy px-2 py-1.5 text-small font-bold text-ink">
            {/* Each group stays on one line, so a narrow screen wraps between terms, never inside one. */}
            <span className="whitespace-nowrap">Next round</span>
            <span className="flex items-center gap-1 whitespace-nowrap tabular">
              <CoinIcon size={12} />
              {rules.baseIncome} base
            </span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              +
              <span className="flex items-center gap-1 text-accent tabular">
                <CoinIcon size={12} />
                {interest}
              </span>
              interest
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              =<span className="font-display text-lg text-accent tabular">{income}</span>
              <Delta key={interestChange.count} value={interestChange.delta} />
            </span>
          </p>
        </div>
      </Scene>

      <label htmlFor={id} className="mt-4 block text-small font-bold text-ink-muted">
        Gold you are holding
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={gold}
        onChange={(e) => setGold(Number(e.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-[var(--color-accent)]"
      />
      {/* Marks follow the thumb's centre, which travels from half a thumb (8px) in from each end. */}
      <div aria-hidden="true" className="relative -mt-2 h-5 text-xs text-ink-muted">
        {Array.from({ length: max / rules.interestPerGold + 1 }, (_, i) => i * rules.interestPerGold).map((mark) => (
          <span key={mark} className="absolute -translate-x-1/2 tabular" style={{ left: `calc(8px + (100% - 16px) * ${mark / max})` }}>
            {mark}
          </span>
        ))}
      </div>
    </Stage>
  );
}
