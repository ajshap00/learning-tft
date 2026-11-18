"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { EASE_SNAP, MOTION, calm, flipFrom, play } from "@/components/game/motion";
import { ShopCard } from "@/components/game/ShopPanel";
import { COST_FILL, UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import type { UnitView } from "@/lib/sets/catalog";
import { StarIcon } from "../icons";
import { Scene, SceneLabel, Stage, StageButton } from "./Stage";

type Copy = { stars: number; key: number };

/** How a pile of copies combines: every 3 one-stars make a 2-star, every 3 two-stars a 3-star. */
function combine(copies: number): Copy[] {
  const per = rules.copiesToUpgrade;
  const three = Math.floor(copies / rules.copiesForThreeStar);
  let rest = copies % rules.copiesForThreeStar;
  const two = Math.floor(rest / per);
  rest %= per;
  return [
    ...Array.from({ length: three }, () => 3),
    ...Array.from({ length: two }, () => 2),
    ...Array.from({ length: rest }, () => 1),
  ].map((stars, key) => ({ stars, key }));
}

const BENCH_SLOTS = 9;

/** Bench slots (by index) that join into a new unit when one more copy is bought, and the slot the new unit lands in. */
function mergePlan(copies: number): { from: number[]; to: number } | null {
  const before = [...combine(copies).map((c) => c.stars), 1];
  const after = combine(copies + 1).map((c) => c.stars);
  const to = before.findIndex((stars, i) => stars !== after[i]);
  if (to < 0 || after.length >= before.length) return null;
  return { from: before.map((_, i) => i).filter((i) => i >= to), to };
}

/**
 * Buy copies of a real unit from the current set from a shop card as the
 * game draws it, and watch them combine on the game's bench: three 1-stars
 * become a 2-star (stars over the portrait), three 2-stars a 3-star. Each
 * bought copy flies from the card to its bench slot; the copy that completes
 * an upgrade lands, then the matching copies slide together into one slot,
 * which lights up with its new stars. A row of marks counts the copies
 * towards the next star. Motion is skipped under reduced motion.
 */
export function UnitMerge({
  alt,
  unit,
  traitIcons,
}: {
  alt: string;
  /** A cheap unit from the current set. */
  unit: UnitView | null;
  traitIcons: Record<string, string | null>;
}) {
  const [copies, setCopies] = useState(0);
  /** A copy bought that completes an upgrade, shown as a loose 1-star while the copies slide together. */
  const [joining, setJoining] = useState(false);
  const benchRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  /** What the last press did, for the motion after it renders. */
  const last = useRef<"bought" | "joined" | null>(null);
  /** Bumped by Start again, so a join still sliding when it is pressed does not add a copy after the reset. */
  const round = useRef(0);
  const name = unit?.name ?? "this unit";
  const cost = unit?.cost ?? rules.minUnitCost;
  const bench = joining ? [...combine(copies), { stars: 1, key: 99 }] : combine(copies);
  const done = copies >= rules.copiesForThreeStar;
  const toNext = rules.copiesToUpgrade - (copies % rules.copiesToUpgrade);
  const completes = !done && toNext === 1;

  function buy() {
    if (done || joining) return;
    if (completes && !calm()) {
      last.current = "bought";
      setJoining(true);
      return;
    }
    last.current = completes ? "joined" : "bought";
    setCopies((c) => Math.min(c + 1, rules.copiesForThreeStar));
  }

  // After a press: the new copy flies in from the shop card; when it completes an upgrade, the copies then slide into one slot.
  useLayoutEffect(() => {
    const what = last.current;
    last.current = null;
    const box = benchRef.current;
    if (!what || !box) return;
    const slots = Array.from(box.querySelectorAll<HTMLElement>("[data-slot]"));
    if (what === "joined") {
      const plan = mergePlan(copies - 1);
      const landed = plan ? slots[plan.to] : null;
      play(landed?.firstElementChild, [{ transform: "scale(0.7)", filter: "brightness(2.2)" }, { transform: "none", filter: "none" }], { speed: "move", id: "star-up" });
      return;
    }
    const newest = slots[bench.length - 1]?.firstElementChild as HTMLElement | null | undefined;
    const card = cardRef.current?.getBoundingClientRect();
    if (newest && card) {
      const size = newest.getBoundingClientRect().width;
      const flight = flipFrom(newest, { left: card.left + card.width / 2 - size / 2, top: card.top + card.height / 2 - size / 2, width: size, height: size }, "buy-flight");
      if (joining) {
        const started = round.current;
        const join = () => {
          if (round.current !== started) return;
          const plan = mergePlan(copies);
          if (!plan) return setCopies((c) => c + 1);
          const target = slots[plan.to].getBoundingClientRect();
          const moves = plan.from.map((i) => {
            const el = slots[i].firstElementChild as HTMLElement | null;
            const at = slots[i].getBoundingClientRect();
            return el?.animate([{ transform: "none" }, { transform: `translateX(${target.left - at.left}px) scale(0.9)`, opacity: 0.85 }], {
              duration: MOTION.base,
              easing: EASE_SNAP,
              fill: "forwards",
            });
          });
          Promise.all(moves.map((m) => m?.finished)).finally(() => {
            if (round.current !== started) return;
            last.current = "joined";
            setJoining(false);
            setCopies((c) => c + 1);
          });
        };
        if (flight) flight.finished.then(join, join);
        else join();
      }
    }
  }, [copies, joining, bench.length]);

  let caption = `${name} is a ${cost}-cost unit, so each copy costs ${cost} gold. Press the shop card to buy copies. ${rules.copiesToUpgrade} copies combine into a 2-star.`;
  if (copies > 0) {
    const toNext = rules.copiesToUpgrade - (copies % rules.copiesToUpgrade);
    caption = `${copies} ${copies === 1 ? "copy" : "copies"} bought. ${toNext} more for the next upgrade.`;
  }
  if (copies > 0 && copies % rules.copiesToUpgrade === 0) {
    caption = `${rules.copiesToUpgrade} copies combined into a 2-star ${name}, much stronger than three separate units.`;
  }
  if (done) {
    caption = `${rules.copiesForThreeStar} copies make a 3-star ${name}, for ${rules.copiesForThreeStar * cost} gold in total. 3-stars are rare and very strong.`;
  }

  return (
    <Stage
      alt={alt}
      picture
      caption={caption}
      controls={
        copies > 0 ? (
          <StageButton
            tone="quiet"
            onClick={() => {
              round.current += 1;
              setJoining(false);
              setCopies(0);
            }}
          >
            Start again
          </StageButton>
        ) : undefined
      }
    >
      <Scene>
        <SceneLabel>Your bench</SceneLabel>
        <div ref={benchRef} className="mt-1.5 grid grid-cols-9 gap-1">
          {Array.from({ length: BENCH_SLOTS }, (_, i) => {
            const c = bench[i];
            const slot = "relative aspect-square rounded-sm bg-ink/[0.06] ring-1 ring-ink/10";
            if (!c || !unit) return <span key={i} data-slot={i} className={slot} />;
            return (
              <span key={i} data-slot={i} className={slot}>
              <span key={`${c.stars}-${c.key}-${copies}`} className="absolute inset-0 overflow-hidden rounded-sm" aria-label={`${name}, ${c.stars} star`} role="img">
                <UnitPortrait unit={unit} sizes="96px" className="absolute inset-0" />
                <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[cost] ?? "bg-cost-1"}`} />
                {c.stars > 1 && (
                  // The stars on a dark pill, so they read over a bright portrait.
                  <span className="absolute inset-x-0 top-0.5 flex justify-center">
                    <span className="flex rounded-full bg-game-deep/85 px-0.5 py-px text-accent">
                      {Array.from({ length: c.stars }, (_, s) => (
                        <StarIcon key={s} size={c.stars === 3 ? 9 : 11} />
                      ))}
                    </span>
                  </span>
                )}
              </span>
              </span>
            );
          })}
        </div>
        {/* The copies towards the next star, as the marks fill: the count the caption gives in words. */}
        {!done && (
          <p aria-hidden="true" className="mt-2 mb-0 flex items-center gap-2 text-xs text-ink-muted">
            <span className="flex gap-1">
              {Array.from({ length: rules.copiesToUpgrade }, (_, i) => (
                <span
                  key={i}
                  className={`size-2.5 rounded-full transition-colors duration-fast ${i < rules.copiesToUpgrade - toNext ? "bg-accent" : "bg-ink/15"}`}
                />
              ))}
            </span>
            {toNext} more {toNext === 1 ? "copy" : "copies"} for the next upgrade
          </p>
        )}
        {bench.length === 0 && <p className="mt-1.5 mb-0 text-xs text-ink-muted">Empty. Buy a copy from the shop.</p>}

        <div className="mt-3 rounded-b-sm border-t-2 border-game-trim/60 bg-game-navy p-2.5">
          <div ref={cardRef} className={`max-w-52 ${done ? "opacity-50" : ""}`}>
            {unit ? (
              <ShopCard
                unit={unit}
                traitIcons={traitIcons}
                onClick={done ? undefined : buy}
                upgrade={completes}
                label={`Buy ${name} for ${cost} gold`}
              />
            ) : null}
          </div>
          <p className="mt-1.5 mb-0 text-xs text-ink-muted">{done ? "No more copies needed." : "Press the shop card to buy a copy."}</p>
        </div>
      </Scene>
    </Stage>
  );
}
