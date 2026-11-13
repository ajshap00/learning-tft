"use client";

import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import { boardLabel, PICTURE_WHAT, type Build } from "@/lib/lessons/example-boards";
import type { UnitView } from "@/lib/sets/catalog";
import { Scene, Stage, StageButton } from "./Stage";

/**
 * A recommended board's carry and the finished items it really holds
 * (lib/lessons/example-boards `carryBuilds`), one at a time: the two real
 * parts of the next item combine into it (from the set's recipes), and it
 * goes on the carry, drawn as the game does: item pictures, and the carry's
 * portrait with its items in a row under it.
 */
export function ItemCombine({ alt, builds, carry, madeUp = false }: { alt: string; builds: Build[]; carry: UnitView | null; madeUp?: boolean }) {
  const [ready, setReady] = useState(false);
  const [onCarry, setOnCarry] = useState(0);
  const slots = rules.itemsPerUnit;
  const shown = builds.slice(0, slots);
  const full = shown.length > 0 && onCarry >= shown.length;
  const build = shown[Math.min(onCarry, shown.length - 1)];
  const name = carry?.name ?? "your carry";

  if (!build) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s item recipes are not downloaded yet, so there is no example.</p>
      </Stage>
    );
  }
  const [first, second] = build.parts;

  let caption = `${first.name} and ${second.name} are item parts. Together they make ${build.item.name}, an item ${name} holds on this board.`;
  if (ready) caption = `${build.item.name} is ready. Give it to ${name}, your carry, your main damage dealer.`;
  else if (full)
    caption = `${name} is full: ${shown.length} items, the build this board gives it. That is usually stronger than 1 item each on ${shown.length} units.`;
  else if (onCarry > 0) caption = `${name} holds ${onCarry} of ${slots} items. Combine the next two parts: ${first.name} and ${second.name} make ${build.item.name}.`;

  function give() {
    setReady(false);
    setOnCarry(onCarry + 1);
  }

  return (
    <Stage
      alt={alt}
      picture={boardLabel({ madeUp }, PICTURE_WHAT.carry)}
      caption={caption}
      controls={
        full ? (
          <StageButton tone="quiet" onClick={() => setOnCarry(0)}>
            Start again
          </StageButton>
        ) : ready ? (
          <StageButton onClick={give}>Give it to your carry</StageButton>
        ) : (
          <StageButton onClick={() => setReady(true)}>Combine the two parts</StageButton>
        )
      }
    >
      <Scene>
        <div className="flex items-start justify-center gap-3 sm:gap-4">
          <div className="flex items-start gap-2">
            {[first, second].map((part, i) => (
              <div
                key={`${onCarry}-${i}`}
                className={`flex w-[4.5rem] flex-col items-center gap-1.5 transition-opacity duration-300 ${ready || full ? "opacity-30" : ""}`}
              >
                <ItemIcon item={part} size={52} focusable className="rounded-md ring-1 ring-game-trim/50" />
                <span className="w-full text-center text-xs leading-tight text-ink-muted">{part.name}</span>
              </div>
            ))}
          </div>
          <span aria-hidden="true" className="mt-3 font-display text-2xl text-game-trim">
            →
          </span>
          <div className="flex w-24 flex-col items-center gap-1.5">
            <span key={`${ready}-${onCarry}`} className={ready ? "animate-flip-in" : ""}>
              {ready ? (
                <ItemIcon item={build.item} size={56} focusable className="rounded-md ring-2 ring-game-trim" />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-md border-2 border-dashed border-game-slate px-1 text-center text-xs leading-tight text-ink-muted">
                  Finished item
                </span>
              )}
            </span>
            <span className="w-full text-center text-xs leading-tight text-ink-muted">{build.item.name}</span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-sm bg-game-navy px-3 pt-3 pb-2">
          <div className="flex flex-col items-center">
            {carry ? (
              <UnitPortrait unit={carry} sizes="112px" edge className="size-14 rounded-sm" />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-sm bg-game-slate text-xs font-bold">Carry</span>
            )}
            <span className="-mt-2 flex gap-px" role="img" aria-label={`${onCarry} of ${slots} item slots used${onCarry > 0 ? `: ${shown.slice(0, onCarry).map((b) => b.item.name).join(", ")}` : ""}`}>
              {Array.from({ length: slots }, (_, i) =>
                i < onCarry && shown[i] ? (
                  <ItemIcon key={i} item={shown[i].item} size={18} className="animate-pop rounded-[3px] ring-1 ring-paper" />
                ) : (
                  <span key={i} className="size-[18px] rounded-[3px] bg-game-deep ring-1 ring-game-slate" />
                ),
              )}
            </span>
          </div>
          <p className="m-0 text-sm text-ink">
            <span className="font-bold">{carry?.name ?? "Your carry"}</span>
            <span className="block text-xs text-ink-muted">Your carry: up to {slots} items, shown under the unit as in the game.</span>
          </p>
        </div>
      </Scene>
    </Stage>
  );
}
