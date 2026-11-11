"use client";

import { useId, useState } from "react";
import rules from "@/data/rules.json";
import { Stage } from "./Stage";

/** Drag the gold you are holding and watch your interest and next-round income change. */
export function InterestCalculator({ alt }: { alt: string }) {
  const id = useId();
  const [gold, setGold] = useState(12);
  const interest = Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);
  const income = rules.baseIncome + interest;
  const max = rules.maxInterestGold + 30;

  return (
    <Stage
      alt={alt}
      caption={
        gold >= rules.maxInterestGold
          ? `At ${rules.maxInterestGold} gold or more you get the most interest, +${rules.maxInterest}. Gold above ${rules.maxInterestGold} earns nothing extra.`
          : `${gold} gold holds ${Math.floor(gold / rules.interestPerGold)} full ${rules.interestPerGold}s, so interest is +${interest}. Save ${
              rules.interestPerGold - (gold % rules.interestPerGold)
            } more for the next +${rules.interestPerStep}.`
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <label htmlFor={id} className="block text-sm font-bold text-ink-muted">
            Gold you are holding
          </label>
          <p className="font-display text-5xl leading-none text-accent tabular">{gold}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold text-ink-muted">Next round you get</p>
          <p className="text-lg">
            <span className="tabular">{rules.baseIncome}</span> base +{" "}
            <span className="font-bold text-correct tabular">{interest}</span> interest ={" "}
            <span className="font-display text-2xl text-ink tabular">{income}</span>
          </p>
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={gold}
        onChange={(e) => setGold(Number(e.target.value))}
        className="mt-5 h-3 w-full cursor-pointer accent-[var(--color-accent)]"
      />
      <div aria-hidden="true" className="relative mt-1 h-5 text-xs text-ink-muted">
        {Array.from({ length: rules.maxInterest + 1 }, (_, i) => i * rules.interestPerGold).map((mark) => (
          <span key={mark} className="absolute -translate-x-1/2 tabular" style={{ left: `${(mark / max) * 100}%` }}>
            {mark}
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2" aria-hidden="true">
        <span className="mr-1 text-sm font-bold text-ink-muted">Interest</span>
        {Array.from({ length: rules.maxInterest }, (_, i) => (
          <span
            key={i}
            className={`flex size-9 items-center justify-center rounded-full font-display text-sm transition-[background-color,transform] duration-300 ${
              i < interest ? "scale-100 bg-accent text-on-accent" : "scale-90 bg-sunken text-ink-muted"
            }`}
          >
            +{rules.interestPerStep}
          </span>
        ))}
      </div>
    </Stage>
  );
}
