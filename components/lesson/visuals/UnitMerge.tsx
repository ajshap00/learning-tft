"use client";

import Image from "next/image";
import { useState } from "react";
import rules from "@/data/rules.json";
import type { LessonArt } from "@/lib/lessons/art";
import { StarIcon } from "../icons";
import { Stage, StageButton } from "./Stage";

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

function UnitPicture({ art, sizes }: { art: LessonArt; sizes: string }) {
  return art.unit?.splashUrl ? (
    <Image src={art.unit.splashUrl} alt="" fill sizes={sizes} quality={90} className="object-cover" />
  ) : (
    <span className="absolute inset-0 bg-raised" />
  );
}

/** Buy copies of a real unit from the current set in the shop and watch them combine on the bench. */
export function UnitMerge({ alt, art }: { alt: string; art: LessonArt }) {
  const [copies, setCopies] = useState(0);
  const name = art.unit?.name ?? "this unit";
  const cost = art.unit?.cost ?? rules.minUnitCost;
  const bench = combine(copies);
  const done = copies >= rules.copiesForThreeStar;

  let caption = `${name} costs ${cost} gold. Tap the shop card to buy copies. ${rules.copiesToUpgrade} copies combine into a 2-star.`;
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
      caption={caption}
      controls={
        copies > 0 ? (
          <StageButton tone="quiet" onClick={() => setCopies(0)}>
            Start over
          </StageButton>
        ) : undefined
      }
    >
      <p className="text-sm font-bold text-ink-muted">The shop</p>
      <button
        type="button"
        onClick={() => setCopies((c) => Math.min(c + 1, rules.copiesForThreeStar))}
        disabled={done}
        className="group mt-2 block w-full max-w-xs cursor-pointer overflow-hidden rounded-card bg-sunken text-left shadow-card transition-transform duration-150 hover:-translate-y-1 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="relative block aspect-[2/1]">
          <UnitPicture art={art} sizes="320px" />
        </span>
        <span className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="font-extrabold">{name}</span>
          <span className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-on-primary">
            {done ? "Sold out" : `Buy · ${cost} gold`}
          </span>
        </span>
      </button>

      <p className="mt-5 text-sm font-bold text-ink-muted">Your bench</p>
      <div className="mt-2 flex min-h-24 flex-wrap items-end gap-3 rounded-card bg-sunken p-3">
        {bench.length === 0 && <p className="self-center text-base text-ink-muted">Empty. Buy a copy.</p>}
        {bench.map((c) => (
          <div
            key={`${c.stars}-${c.key}-${copies}`}
            className={`animate-pop overflow-hidden rounded-control bg-surface ${
              c.stars === 3 ? "w-40 ring-3 ring-accent" : c.stars === 2 ? "w-32 ring-2 ring-correct" : "w-20"
            }`}
          >
            <span className="relative block aspect-[2/1]">
              <UnitPicture art={art} sizes="160px" />
            </span>
            <span className="flex items-center justify-center gap-0.5 py-1 text-accent" aria-label={`${c.stars} star`}>
              {Array.from({ length: c.stars }, (_, s) => (
                <StarIcon key={s} size={14} />
              ))}
            </span>
          </div>
        ))}
      </div>
    </Stage>
  );
}
