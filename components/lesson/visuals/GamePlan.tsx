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
const PLAN: { stage: string; title: string; steps: string[] }[] = [
  {
    stage: "1",
    title: "Get started",
    steps: [
      "Buy units you can pair up, so they upgrade quickly.",
      "Take the item part you need on the first carousel.",
      "Fill every slot your level allows.",
    ],
  },
  {
    stage: "2",
    title: "Build items, save gold",
    steps: [
      "Combine item parts into finished items.",
      `Start saving towards ${rules.maxInterestGold} gold for interest.`,
      `Pick an augment at ${rules.augmentRounds.split(",")[0]}.`,
    ],
  },
  {
    stage: "3",
    title: "Level up steadily",
    steps: [
      `Reach level 6 around ${AT.level6Round}, and 7 around ${AT.level7Round}.`,
      "Choose your carry and move items onto it.",
      "Look at other boards: who wants the same units?",
    ],
  },
  {
    stage: "4",
    title: "Upgrade your team",
    steps: [
      `Reach level 8 around ${AT.level8Round}, then spend saved gold on rerolls.`,
      "Aim to upgrade your strongest units to 2 stars.",
      "Protect your carry with a tank beside it.",
    ],
  },
  {
    stage: "5+",
    title: "Finish strong",
    steps: [
      "Level up again if your gold allows, for stronger units.",
      "About to be knocked out? Spend all your gold.",
      "Move units to beat the player you face next.",
    ],
  },
];

export function GamePlan({ alt }: { alt: string }) {
  const [picked, setPicked] = useState(0);
  const step = PLAN[picked];

  return (
    <Stage alt={alt} caption={`Stage ${step.stage}: ${step.title.toLowerCase()}.`}>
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
            <li key={s} className="flex items-start gap-3 rounded-control bg-sunken px-3 py-2.5 text-base">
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
