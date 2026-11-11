"use client";

import { useState } from "react";
import rules from "@/data/rules.json";
import { Stage, StageButton } from "./Stage";

const MAX_LEVEL = 10;

/** Step your level up and down: board slots unlock one per level. */
export function LevelSlots({ alt }: { alt: string }) {
  const [level, setLevel] = useState(3);
  return (
    <Stage
      alt={alt}
      caption={`Level ${level}: up to ${level} units on the board. Buying experience costs ${rules.xpCost} gold for ${rules.xpPerBuy} experience, and each level needs more than the last.`}
      controls={
        <>
          <StageButton tone="quiet" onClick={() => setLevel(Math.max(1, level - 1))} disabled={level <= 1}>
            Level down
          </StageButton>
          <StageButton onClick={() => setLevel(Math.min(MAX_LEVEL, level + 1))} disabled={level >= MAX_LEVEL}>
            Level up
          </StageButton>
        </>
      }
    >
      <div className="flex items-center gap-5">
        <div className="text-center">
          <p className="text-sm font-bold text-ink-muted">Level</p>
          <p key={level} className="animate-pop font-display text-6xl leading-none text-accent tabular">
            {level}
          </p>
        </div>
        <div className="grid flex-1 grid-cols-5 gap-2" aria-hidden="true">
          {Array.from({ length: MAX_LEVEL }, (_, i) => (
            <span
              key={i}
              className={`flex aspect-square items-center justify-center rounded-control font-display text-sm transition-[background-color,transform] duration-300 ${
                i < level
                  ? "scale-100 bg-correct-tint text-correct"
                  : "scale-95 border-2 border-dashed border-line-strong text-ink-muted"
              }`}
            >
              {i < level ? i + 1 : "–"}
            </span>
          ))}
        </div>
      </div>
    </Stage>
  );
}
