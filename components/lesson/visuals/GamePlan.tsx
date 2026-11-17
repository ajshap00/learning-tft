"use client";

import { useState } from "react";
import rules from "@/data/rules.json";
import { getLevelling, levelTimingPlaceholders } from "@/lib/levelling";
import { CheckIcon } from "../icons";
import { Stage } from "./Stage";
import { pickLook } from "./Switches";

/** Usual level timings, the same "mixed results" cells the cheat sheet table shows. */
const AT = levelTimingPlaceholders(getLevelling());

/** A beginner's game plan, stage by stage. Advice for before the game, never read during one. */
/** `why` is the caption: the reason behind the stage's steps, from the lessons, so it adds to the heading rather than repeating it. */
const PLAN: { stage: string; title: string; why: string; steps: string[] }[] = [
  {
    stage: "1",
    title: "Get started",
    why: "Why: pairs upgrade into 2-stars quickly, and early losses cost only a little health while you build.",
    steps: [
      "Buy units you can pair up, so they upgrade quickly.",
      "Pick up the components the monsters drop.",
      "Fill every slot your level allows.",
    ],
  },
  {
    stage: "2",
    title: "Build items, save gold",
    why: "Why: gold saved early earns interest in every round still to come, and items help in every fight.",
    steps: [
      "Combine components into finished items.",
      `Save toward ${rules.maxInterestGold} gold. Spend on level ups that keep you on pace, and on cheap copies from the gold above your last full ${rules.interestPerGold}. Health getting low? Spend to stop the losses.`,
      `Pick an augment at ${rules.augmentRounds.split(",")[0]}.`,
    ],
  },
  {
    stage: "3",
    title: "Level up, keep saving",
    why: "Why: your level decides how many units fight and which unit costs the shop offers you.",
    steps: [
      `Reach level 6 around ${AT.level6Round}, and 7 around ${AT.level7Round}.`,
      `Keep saving, except for level ups on pace, a unit you need bought with gold above your last full ${rules.interestPerGold}, or a roll or two for a long win streak or pairs your final board keeps. A board that stays at a low level rolls the gold above ${rules.maxInterestGold} there. Health getting low? Spend to stop the losses.`,
      "Choose your carry, and sell early holders to free their items for it.",
    ],
  },
  {
    stage: "4",
    title: "The big roll",
    why: "Why: each stage makes a lost fight cost more, so this is where saved gold becomes a stronger team.",
    steps: [
      `Reach level 8 around ${AT.level8Round}, then roll your savings. A 5-cost carry waits for level 9.`,
      "Roll until your carry and main tank are 2 stars and the board can win, then stop and save again.",
      "Look at other boards: who wants the same units?",
    ],
  },
  {
    stage: "5+",
    title: "Finish strong",
    why: "Why: few rounds are left for saved gold to earn interest, and gold you still hold when you are knocked out is wasted.",
    steps: [
      "Spend freely: level toward 9 or upgrade, whichever makes your board stronger now.",
      "About to be knocked out? Spend all your gold.",
      "Move units to beat the player you face next.",
    ],
  },
];

export function GamePlan({ alt }: { alt: string }) {
  const [picked, setPicked] = useState(0);
  const step = PLAN[picked];

  return (
    <Stage alt={alt} caption={step.why}>
      <div role="tablist" aria-label="Stages" className="flex gap-2">
        {PLAN.map((p, i) => (
          <button
            key={p.stage}
            type="button"
            role="tab"
            aria-selected={i === picked}
            onClick={() => setPicked(i)}
            className={`flex flex-1 flex-col items-center justify-center py-1 ${pickLook(i === picked)}`}
          >
            <span className="text-xs font-bold text-ink-muted">Stage</span>
            <span className="font-display text-lg leading-none">{p.stage}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" key={picked} className="mt-4 animate-rise">
        <h3 className="text-xl">{step.title}</h3>
        <ul className="mt-3 list-none space-y-2 p-0">
          {step.steps.map((s) => (
            <li key={s} className="flex items-start gap-3 rounded-control bg-sunken px-3 py-2.5 text-body">
              <span aria-hidden="true" className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-correct-tint text-correct">
                <CheckIcon size={14} />
              </span>
              {s}
            </li>
          ))}
        </ul>
      </div>
    </Stage>
  );
}
