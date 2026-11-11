"use client";

import { useState } from "react";
import rules from "@/data/rules.json";
import { CheckIcon } from "../icons";
import { Stage } from "./Stage";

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
      `Start saving toward ${rules.maxInterestGold} gold for interest.`,
      `Pick an augment at ${rules.augmentRounds.split(",")[0]}.`,
    ],
  },
  {
    stage: "3",
    title: "Level up steadily",
    steps: [
      "Reach level 6 around 3-2.",
      "Choose your carry and move items onto it.",
      "Look at other boards: who wants the same units?",
    ],
  },
  {
    stage: "4",
    title: "Upgrade your team",
    steps: [
      "Level to 7 around 4-1, then spend saved gold on rerolls.",
      "Aim to upgrade your strongest units to 2 stars.",
      "Protect your carry with a tank beside it.",
    ],
  },
  {
    stage: "5+",
    title: "Finish strong",
    steps: [
      "Push to level 8 for stronger units.",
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
            className={`flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center rounded-control font-display transition-[background-color,transform] duration-150 ${
              i === picked ? "-translate-y-0.5 bg-accent text-on-accent" : "bg-sunken text-ink hover:bg-raised"
            }`}
          >
            <span className="text-[10px] tracking-widest opacity-80">Stage</span>
            <span className="text-lg leading-none">{p.stage}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" key={picked} className="animate-rise mt-5">
        <h3 className="text-2xl">{step.title}</h3>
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
