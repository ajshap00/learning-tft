"use client";

import { HexBoard } from "@/components/game/HexBoard";
import { TraitBadge } from "@/components/game/TraitBadge";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { PictureLabel } from "@/components/lesson/visuals/Stage";
import type { SceneView } from "@/lib/lessons/scenario-scene";
import { ItemPic, Tag } from "./figures/parts";

/**
 * A situation's picture (lib/lessons/scenario-scene): your board at the
 * moment's stage and level as a recommended board has it then, the bench
 * (pairs ringed, a unit waiting marked), item parts waiting and, when asked,
 * the trait list. Drawn the way the game shows them and labelled as a
 * picture; the drawing is decoration for sighted readers and its words are
 * the alt text, read out instead.
 */
export function ScenarioScene({ view }: { view: SceneView }) {
  const benchUsed = view.bench.some(Boolean);
  return (
    <figure className="m-0 min-w-0">
      <PictureLabel text={view.label} />
      <div aria-hidden="true" className="arena rounded-control p-3 sm:p-4">
        <div className="@container">
          <div className={view.traitList ? "flex flex-col gap-3 @[34rem]:flex-row-reverse @[34rem]:items-center @[34rem]:gap-4" : undefined}>
            <div className="mx-auto w-full max-w-[24rem] min-w-0">
              <Tag className="block text-center">Front · nearest the enemy</Tag>
              <HexBoard
                className="mt-1"
                cardFocus={false}
                pieces={view.pieces.map((p) => ({ row: p.row, col: p.col, marked: p.marked, unit: { ...p.face, stars: p.stars, items: p.items } }))}
              />
              <Tag className="mt-1 block text-center">Back</Tag>
              {view.note && <p className="m-0 mt-1.5 text-center text-small font-bold text-accent">{view.note}</p>}
            </div>
            {view.traitList && (
              <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0 @[34rem]:w-40 @[34rem]:shrink-0 @[34rem]:flex-col @[34rem]:flex-nowrap">
                {view.traitList.map(({ trait, count, tier }) => (
                  <li
                    key={trait.name}
                    className={`rounded-l-game rounded-r-full py-0.5 pr-2 pl-0.5 ${tier === "inactive" ? "bg-game-navy/50 opacity-70" : "bg-gradient-to-r from-game-navy-hi to-game-navy/70 shadow-game-panel"}`}
                  >
                    <TraitBadge
                      name={trait.name}
                      iconUrl={trait.iconUrl}
                      tier={tier}
                      count={count}
                      breakpoints={trait.breakpoints}
                      tiers={trait.tiers}
                      nextAt={tier === "inactive" ? (trait.breakpoints.find((n) => n > count) ?? null) : null}
                      size={22}
                      className="text-xs"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {(benchUsed || view.parts.length > 0) && (
          <div className="mt-3 border-t border-ink/10 pt-3">
            <Tag>Bench</Tag>
            <div className="mt-1.5 grid grid-cols-9 gap-1">
              {view.bench.map((unit, i) => (
                <span
                  key={i}
                  className={`relative aspect-square overflow-hidden rounded-game-sm game-well shadow-game-well ${
                    unit?.pair ? "ring-2 ring-accent" : unit?.waiting ? "ring-2 ring-sky" : "ring-1 ring-ink/10"
                  }`}
                >
                  {unit && <UnitPortrait unit={unit.face} card={false} sizes="40px" quality={75} className="absolute inset-0.5 rounded-[2px]" />}
                </span>
              ))}
            </div>
            <p className="m-0 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-small font-bold">
              {view.bench.some((u) => u?.pair) && <span className="text-accent">Ringed yellow: a copy that pairs with a unit on the board</span>}
              {view.bench.some((u) => u?.waiting) && <span className="text-sky">Ringed blue: a strong unit on the bench, ready once you level up</span>}
            </p>
            {view.parts.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Tag>Components</Tag>
                {view.parts.map((part, i) => (
                  <ItemPic key={`${part.name}-${i}`} item={part} size={28} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <figcaption className="sr-only">{view.alt}</figcaption>
    </figure>
  );
}
