"use client";

import Image from "next/image";
import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import type { LessonArt } from "@/lib/lessons/art";
import { Stage, StageButton } from "./Stage";

/**
 * Two real item parts from the current set combine into the finished item
 * that pair really makes (from the set's recipes), and finished items go on
 * your carry (up to 3), drawn as the game does: item pictures, and the
 * carry's portrait with its items in a row under it. Without recipe data the
 * finished item is a plain tile.
 */
export function ItemCombine({ alt, art }: { alt: string; art: LessonArt }) {
  const [ready, setReady] = useState(false);
  const [onCarry, setOnCarry] = useState(0);
  const [first, second] = art.components;
  const finished = art.finished;
  const carry = art.positioning?.carry ?? null;
  const full = onCarry >= rules.itemsPerUnit;

  let caption = first && second
    ? finished
      ? `${first.name} and ${second.name} are item parts. Together they make ${finished.name}.`
      : `${first.name} and ${second.name} are item parts. Two parts make one finished item.`
    : "Two item parts make one finished item.";
  if (ready)
    caption = `${finished ? finished.name : "A finished item"} is ready. Give it to your carry, your main damage dealer.`;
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
      picture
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
      <div className="rounded-control bg-game-deep/70 p-3">
        <div className="flex items-center justify-center gap-3">
          <div className="flex items-start gap-2">
            {[first, second].map((part, i) => (
              <div key={i} className={`flex w-16 flex-col items-center gap-1 transition-opacity duration-300 ${ready ? "opacity-30" : ""}`}>
                {part ? (
                  <ItemIcon item={part} size={48} focusable className="rounded-md ring-1 ring-game-trim/50" />
                ) : (
                  <span className="size-12 rounded-md bg-game-slate" />
                )}
                <span className="w-full text-center text-[11px] leading-tight text-ink-muted">{part?.name ?? "Item part"}</span>
              </div>
            ))}
          </div>
          <span aria-hidden="true" className="font-display text-2xl text-game-trim">
            →
          </span>
          <div className="flex w-20 flex-col items-center gap-1">
            <span key={`${ready}-${onCarry}`} className={ready ? "animate-flip-in" : ""}>
              {ready && finished ? (
                <ItemIcon item={finished} size={56} focusable className="rounded-md ring-2 ring-game-trim" />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-md border-2 border-dashed border-game-slate px-1 text-center text-[10px] leading-tight text-ink-muted">
                  Finished item
                </span>
              )}
            </span>
            {finished && <span className="w-full text-center text-[11px] leading-tight text-ink-muted">{finished.name}</span>}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-sm bg-game-navy p-2.5">
          <div className="flex flex-col items-center">
            {carry ? (
              <UnitPortrait unit={carry} sizes="112px" edge className="size-14 rounded-sm" />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-sm bg-game-slate text-xs font-bold">Carry</span>
            )}
            <span className="-mt-2 flex gap-px" role="img" aria-label={`${onCarry} of ${rules.itemsPerUnit} item slots used`}>
              {Array.from({ length: rules.itemsPerUnit }, (_, i) =>
                i < onCarry && finished?.imageUrl ? (
                  <Image key={i} src={finished.imageUrl} alt="" width={18} height={18} className="animate-pop rounded-[3px] ring-1 ring-paper" />
                ) : (
                  <span key={i} className={`size-[18px] rounded-[3px] ring-1 ${i < onCarry ? "animate-pop bg-accent ring-paper" : "bg-game-deep ring-game-slate"}`} />
                ),
              )}
            </span>
          </div>
          <p className="m-0 text-sm text-ink">
            <span className="font-bold">{carry?.name ?? "Your carry"}</span>
            <span className="block text-xs text-ink-muted">Your carry: up to {rules.itemsPerUnit} items, shown under the unit as in the game.</span>
          </p>
        </div>
      </div>
    </Stage>
  );
}
