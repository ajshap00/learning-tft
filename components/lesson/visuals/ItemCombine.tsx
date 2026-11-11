"use client";

import Image from "next/image";
import { useState } from "react";
import rules from "@/data/rules.json";
import type { LessonArt } from "@/lib/lessons/art";
import { Stage, StageButton } from "./Stage";

/**
 * Two real item parts from the current set combine into a finished item, and
 * finished items go on your carry (up to 3). Recipes differ per pair, so the
 * finished item is shown as a generic tile, never a claimed recipe.
 */
export function ItemCombine({ alt, art }: { alt: string; art: LessonArt }) {
  const [ready, setReady] = useState(false);
  const [onCarry, setOnCarry] = useState(0);
  const [first, second] = art.components;
  const full = onCarry >= rules.itemsPerUnit;

  let caption = first && second
    ? `${first.name} and ${second.name} are item parts. Two parts make one finished item.`
    : "Two item parts make one finished item.";
  if (ready) caption = "A finished item is ready. Give it to your carry, your main damage dealer.";
  else if (full)
    caption = `Your carry is full: ${rules.itemsPerUnit} items. That is usually stronger than 1 item each on ${rules.itemsPerUnit} units.`;
  else if (onCarry > 0)
    caption = `Your carry holds ${onCarry} of ${rules.itemsPerUnit} items. Combine two more parts to add another.`;

  function give() {
    setReady(false);
    setOnCarry(onCarry + 1);
  }

  return (
    <Stage
      alt={alt}
      caption={caption}
      controls={
        full ? (
          <StageButton tone="quiet" onClick={() => setOnCarry(0)}>
            Start over
          </StageButton>
        ) : ready ? (
          <StageButton onClick={give}>Give it to your carry</StageButton>
        ) : (
          <StageButton onClick={() => setReady(true)}>Combine the two parts</StageButton>
        )
      }
    >
      <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-start justify-center gap-3">
          {[first, second].map((part, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div
                className={`relative size-16 overflow-hidden rounded-control bg-sunken transition-opacity duration-300 ${
                  ready ? "opacity-30" : ""
                }`}
              >
                {part && <Image src={part.imageUrl} alt="" fill sizes="64px" quality={90} />}
              </div>
              <span className="max-w-24 text-center text-xs text-ink-muted">{part?.name ?? "Item part"}</span>
            </div>
          ))}
        </div>
        <span aria-hidden="true" className="text-center font-display text-3xl text-accent">
          =
        </span>
        <div className="flex justify-center">
          <div
            key={`${ready}-${onCarry}`}
            className={`flex size-20 items-center justify-center rounded-card px-2 text-center font-display text-xs leading-tight ${
              ready
                ? "animate-flip-in bg-accent text-on-accent shadow-card"
                : "border-2 border-dashed border-line-strong text-ink-muted"
            }`}
          >
            Finished item
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4 rounded-card bg-sunken p-4">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-control bg-raised font-display text-xs">
          Carry
        </div>
        <div className="flex gap-2" role="img" aria-label={`${onCarry} of ${rules.itemsPerUnit} item slots used`}>
          {Array.from({ length: rules.itemsPerUnit }, (_, i) => (
            <span
              key={i}
              className={`size-10 rounded-lg ${
                i < onCarry ? "animate-pop bg-accent" : "border-2 border-dashed border-line-strong"
              }`}
            />
          ))}
        </div>
      </div>
    </Stage>
  );
}
