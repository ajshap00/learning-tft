"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { EASE_SNAP, MOTION, calm, flipFrom, play } from "@/components/game/motion";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import { boardLabel, PICTURE_WHAT, type Build } from "@/lib/lessons/example-boards";
import { listWords } from "@/lib/format";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { Scene, Stage, StageButton } from "./Stage";

/**
 * A recommended board's carry and the finished items it really holds
 * (lib/lessons/example-boards `carryBuilds`), one at a time: the two real
 * parts of the next item combine into it (from the set's recipes), and it
 * goes on the carry, drawn as the game does: item pictures, and the carry's
 * portrait with its items in a row under it. Combining slides the two parts
 * together into the finished slot, where the item turns over; giving it flies
 * the item from that slot into the carry's next item slot, which lights up.
 * Motion is skipped under reduced motion.
 */
/** A component with the stats it gives, from set data: "B.F. Sword (attack damage)"; the name alone when the data has none. */
function gives(part: ItemView): string {
  return part.statWords?.length ? `${part.name} (${listWords(part.statWords)})` : part.name;
}

export function ItemCombine({ alt, builds, carry, madeUp = false }: { alt: string; builds: Build[]; carry: UnitView | null; madeUp?: boolean }) {
  const [ready, setReady] = useState(false);
  const [onCarry, setOnCarry] = useState(0);
  const sceneRef = useRef<HTMLDivElement>(null);
  /** Where the finished item was before it was given, so it can fly from there to the carry. */
  const flight = useRef<DOMRect | null>(null);
  const [busy, setBusy] = useState(false);

  // The item just given flies from the finished slot into its slot under the carry.
  useLayoutEffect(() => {
    const from = flight.current;
    flight.current = null;
    if (!from || onCarry === 0) return;
    const slot = sceneRef.current?.querySelector<HTMLElement>(`[data-carry-slot="${onCarry - 1}"]`);
    if (!slot) return;
    flipFrom(slot, from, "item-equip");
    play(slot.parentElement?.previousElementSibling, [{ filter: "brightness(1)" }, { filter: "brightness(1.6)", offset: 0.7 }, { filter: "brightness(1)" }], {
      ms: MOTION.move + 120,
      id: "item-equip-glow",
    });
  }, [onCarry]);
  const slots = rules.itemsPerUnit;
  const shown = builds.slice(0, slots);
  const full = shown.length > 0 && onCarry >= shown.length;
  const build = shown[Math.min(onCarry, shown.length - 1)];
  const name = carry?.name ?? "your carry";

  if (!build) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">This set&apos;s item recipes are not downloaded yet, so there is no example.</p>
      </Stage>
    );
  }
  const [first, second] = build.parts;

  let caption = `${gives(first)} and ${gives(second)} are components. Together they make ${build.item.name}, an item ${name} holds on this board.`;
  if (ready) caption = `${build.item.name} is ready. Give it to ${name}, your carry and main damage dealer.`;
  else if (full)
    caption = `${name} is full: ${shown.length} items, the build this board gives it. That is usually stronger than 1 item each on ${shown.length} units.`;
  else if (onCarry > 0) caption = `${name} holds ${onCarry} of ${slots} items. Combine the next two components: ${gives(first)} and ${gives(second)} make ${build.item.name}.`;

  function give() {
    flight.current = sceneRef.current?.querySelector<HTMLElement>("[data-finished]")?.getBoundingClientRect() ?? null;
    setReady(false);
    setOnCarry(onCarry + 1);
  }

  /** The two parts slide together into the finished slot, then the item appears there. */
  function combineParts() {
    const scene = sceneRef.current;
    const target = scene?.querySelector<HTMLElement>("[data-finished]")?.getBoundingClientRect();
    const parts = Array.from(scene?.querySelectorAll<HTMLElement>("[data-part]") ?? []);
    if (calm() || !target || parts.length === 0) {
      setReady(true);
      return;
    }
    setBusy(true);
    const moves = parts.map((el) => {
      const at = el.getBoundingClientRect();
      const dx = target.left + target.width / 2 - (at.left + at.width / 2);
      const dy = target.top + target.height / 2 - (at.top + at.height / 2);
      return el.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0 }], {
        duration: MOTION.move,
        easing: EASE_SNAP,
        fill: "forwards",
      });
    });
    Promise.all(moves.map((m) => m.finished)).finally(() => {
      moves.forEach((m) => m.cancel());
      setBusy(false);
      setReady(true);
    });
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
          <StageButton onClick={combineParts} disabled={busy}>
            Combine the two components
          </StageButton>
        )
      }
    >
      <Scene>
        <div ref={sceneRef}>
        <div className="flex items-start justify-center gap-3 py-2 sm:gap-5">
          <div className="flex items-start gap-2">
            {[first, second].map((part, i) => (
              <div
                key={`${onCarry}-${i}`}
                className={`flex w-[4.5rem] flex-col items-center gap-1.5 sm:w-20 transition-opacity duration-slow ${ready || full ? "opacity-30" : ""}`}
              >
                <span data-part>
                  <ItemIcon item={part} size={64} focusable className="rounded-md ring-1 ring-game-trim/50" />
                </span>
                <span className="w-full text-center text-xs leading-tight text-ink-muted">{part.name}</span>
              </div>
            ))}
          </div>
          <span aria-hidden="true" className="mt-4 font-display text-2xl text-game-trim">
            →
          </span>
          <div className="flex w-24 flex-col items-center gap-1.5 sm:w-28">
            <span key={`${ready}-${onCarry}`} data-finished className={ready ? "animate-pop" : ""}>
              {ready ? (
                <ItemIcon item={build.item} size={64} focusable className="rounded-md ring-2 ring-game-trim" />
              ) : (
                <span className="flex size-16 items-center justify-center rounded-md border-2 border-dashed border-game-slate px-1 text-center text-xs leading-tight text-ink-muted">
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
              <UnitPortrait unit={carry} sizes="128px" edge className="size-16 rounded-sm" />
            ) : (
              <span className="flex size-16 items-center justify-center rounded-sm bg-game-slate text-xs font-bold">Carry</span>
            )}
            <span className="-mt-2 flex gap-px" role="img" aria-label={`${onCarry} of ${slots} item slots used${onCarry > 0 ? `: ${shown.slice(0, onCarry).map((b) => b.item.name).join(", ")}` : ""}`}>
              {Array.from({ length: slots }, (_, i) =>
                i < onCarry && shown[i] ? (
                  <span key={i} data-carry-slot={i} className="relative">
                    <ItemIcon item={shown[i].item} size={20} className="rounded-[3px] ring-1 ring-paper" />
                  </span>
                ) : (
                  <span key={i} className="size-5 rounded-[3px] bg-game-deep ring-1 ring-game-slate" />
                ),
              )}
            </span>
          </div>
          <p className="m-0 text-small text-ink">
            <span className="font-bold">{carry?.name ?? "Your carry"}</span>
            <span className="block text-xs text-ink-muted">Your carry: up to {slots} items, shown under the unit as in the game.</span>
          </p>
        </div>
        </div>
      </Scene>
    </Stage>
  );
}
