"use client";

import { useState } from "react";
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

/**
 * Buy copies of a real unit from the current set from a shop card as the
 * game draws it, and watch them combine on the game's bench: three 1-stars
 * become a 2-star (stars over the portrait), three 2-stars a 3-star.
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
  const name = unit?.name ?? "this unit";
  const cost = unit?.cost ?? rules.minUnitCost;
  const bench = combine(copies);
  const done = copies >= rules.copiesForThreeStar;

  let caption = `${name} is a ${cost}-cost unit, so each copy costs ${cost} gold. Tap the shop card to buy copies. ${rules.copiesToUpgrade} copies combine into a 2-star.`;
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
          <StageButton tone="quiet" onClick={() => setCopies(0)}>
            Start again
          </StageButton>
        ) : undefined
      }
    >
      <Scene>
        <SceneLabel>Your bench</SceneLabel>
        <div className="mt-1.5 grid grid-cols-9 gap-1">
          {Array.from({ length: BENCH_SLOTS }, (_, i) => {
            const c = bench[i];
            const slot = "relative aspect-square overflow-hidden rounded-sm bg-ink/[0.06] ring-1 ring-ink/10";
            if (!c || !unit) return <span key={i} className={slot} />;
            return (
              <span key={`${c.stars}-${c.key}-${copies}`} className={`${slot} animate-pop`} aria-label={`${name}, ${c.stars} star`} role="img">
                <UnitPortrait unit={unit} sizes="96px" className="absolute inset-0" />
                <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[cost] ?? "bg-cost-1"}`} />
                {c.stars > 1 && (
                  <span className="absolute inset-x-0 top-0.5 flex justify-center text-accent">
                    {Array.from({ length: c.stars }, (_, s) => (
                      <StarIcon key={s} size={c.stars === 3 ? 8 : 10} className="stroke-paper" />
                    ))}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        {bench.length === 0 && <p className="mt-1.5 mb-0 text-xs text-ink-muted">Empty. Buy a copy from the shop.</p>}

        <div className="mt-3 rounded-b-sm border-t-2 border-game-trim/60 bg-game-navy p-2.5">
          <div className={`max-w-52 ${done ? "opacity-50" : ""}`}>
            {unit ? (
              <ShopCard
                unit={unit}
                traitIcons={traitIcons}
                onClick={done ? undefined : () => setCopies((c) => Math.min(c + 1, rules.copiesForThreeStar))}
                label={`Buy ${name} for ${cost} gold`}
              />
            ) : null}
          </div>
          <p className="mt-1.5 mb-0 text-xs text-ink-muted">{done ? "No more copies needed." : "Tap the shop card to buy a copy."}</p>
        </div>
      </Scene>
    </Stage>
  );
}
