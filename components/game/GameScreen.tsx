"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import { CoinIcon } from "@/components/lesson/icons";
import type { UnitView } from "@/lib/sets/catalog";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { HexBoard } from "./HexBoard";
import { HoverCard } from "./HoverCard";
import { TraitInfo, UnitInfo } from "./InfoCards";
import { ItemIcon } from "./ItemIcon";
import { COST_FILL, UnitPortrait } from "./UnitPortrait";

/** Slots in the item storage menu under the traits (two columns). */
const ITEM_SLOTS = 8;

const ORDER: ScreenAreaId[] = ["stage", "traits", "board", "players", "items", "bench", "gold", "level", "shop"];

/**
 * A picture of the game screen as it looks on a computer, drawn with the
 * current set's real units, traits and items: stage tracker, trait list with
 * the item storage under it, board, bench, player list, gold, level buttons
 * and shop. Every part can be picked (on the picture or from the row of
 * names) and is then outlined and explained. Pointing at a unit, a trait or
 * an item shows its card, as the game does. `highlight` starts on one part, for a lesson about it (give
 * the component a `key` per lesson so it starts fresh on each).
 * A made-up moment for teaching: it never shows a live game.
 */
export function GameScreen({ screen, highlight }: { screen: DemoScreen; highlight?: ScreenAreaId }) {
  const [picked, setPicked] = useState<ScreenAreaId>(highlight ?? "shop");
  const area = SCREEN_AREAS[picked];
  const part = (id: ScreenAreaId, className: string, children: ReactNode) => (
    <Part id={id} picked={picked} onPick={setPicked} className={className}>
      {children}
    </Part>
  );

  return (
    <div>
      <div role="group" aria-label="Parts of the game screen" className="flex flex-wrap gap-2">
        {ORDER.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === picked}
            onClick={() => setPicked(id)}
            className={`inline-flex min-h-12 cursor-pointer items-center rounded-control px-3.5 text-sm font-bold transition-colors duration-150 sm:text-base ${
              id === picked ? "bg-accent text-on-accent" : "bg-surface text-ink shadow-card hover:bg-raised"
            }`}
          >
            {SCREEN_AREAS[id].label}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="mt-3 rounded-control bg-surface px-4 py-3 text-base shadow-card">
        <strong className="font-bold text-accent">{area.name}. </strong>
        {area.text}
      </p>

      {/* The picture. It keeps a readable size and scrolls sideways on a phone. */}
      <div className="mt-3 overflow-x-auto rounded-card shadow-lift">
        <div
          aria-hidden="true"
          className="arena grid min-w-[46rem] grid-cols-[10rem_minmax(0,1fr)_9.5rem] gap-x-3 gap-y-2 p-3 text-ink"
        >
          <div className="col-start-1 row-start-1 row-span-3 flex flex-col gap-3 self-start">
            {part(
              "traits",
              "",
              <ul className="m-0 list-none space-y-1.5 p-0">
                {screen.traits.map((trait) => (
                  <li key={trait.id}>
                    <HoverCard
                      card={<TraitInfo trait={trait} members={trait.members} count={trait.count} nextAt={trait.nextAt} onBoard={trait.onBoard} />}
                      className="flex items-center gap-2 rounded-md hover:bg-ink/10"
                    >
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-md ${
                          trait.active ? "bg-accent" : "bg-ink/10"
                        }`}
                      >
                        {trait.iconUrl && (
                          <Image
                            src={trait.iconUrl}
                            alt=""
                            width={20}
                            height={20}
                            className={trait.active ? "brightness-0" : "opacity-60"}
                          />
                        )}
                      </span>
                      <span className={`min-w-0 leading-tight ${trait.active ? "" : "text-ink-muted"}`}>
                        <span className="block truncate text-sm font-bold">{trait.name}</span>
                        <span className="block text-xs tabular">
                          {trait.count}
                          {trait.nextAt ? ` / ${trait.nextAt}` : ""}
                        </span>
                      </span>
                    </HoverCard>
                  </li>
                ))}
              </ul>,
            )}
            {part(
              "items",
              "self-start",
              <div className="grid grid-cols-2 gap-1 rounded-md bg-paper/70 p-1">
                {Array.from({ length: ITEM_SLOTS }, (_, i) => {
                  const item = screen.itemBench[i];
                  return item ? (
                    <ItemIcon key={i} item={item} size={32} />
                  ) : (
                    <span key={i} className="size-8 rounded-md bg-ink/[0.08]" />
                  );
                })}
              </div>,
            )}
          </div>

          {part(
            "stage",
            "col-start-2 row-start-1 justify-self-center",
            <div className="flex items-center gap-3 rounded-full bg-paper/80 px-4 py-1.5 text-sm font-bold">
              <span className="font-display text-accent">{screen.stage}</span>
              <span className="flex gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span key={i} className={`size-2.5 rounded-full ${i < 4 ? "bg-ink-muted" : i === 4 ? "bg-accent" : "bg-ink/20"}`} />
                ))}
              </span>
              <span className="text-ink-muted tabular">0:21</span>
            </div>,
          )}

          {part(
            "board",
            "col-start-2 row-start-2",
            <div className="px-2 pt-1 pb-2">
              <p className="mb-1 text-center text-xs font-bold text-ink-muted">enemy side</p>
              <HexBoard
                pieces={screen.board.map((b) => ({
                  row: b.row,
                  col: b.col,
                  card: <UnitInfo unit={b.unit} />,
                  unit: { ...b.unit, stars: b.stars, items: b.items },
                }))}
              />
            </div>,
          )}

          {part(
            "players",
            "col-start-3 row-start-1 row-span-3 self-start",
            <ol className="m-0 list-none space-y-1.5 p-0">
              {screen.players.map((player) => (
                <li
                  key={player.name}
                  className={`flex items-center justify-between gap-2 rounded-full py-1 pr-1 pl-3 text-sm ${
                    player.you ? "bg-accent font-bold text-on-accent" : "bg-paper/70"
                  }`}
                >
                  <span className="truncate">{player.name}</span>
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular ${
                      player.you ? "bg-on-accent text-accent" : player.health < 40 ? "bg-primary text-on-primary" : "bg-correct text-on-accent"
                    }`}
                  >
                    {player.health}
                  </span>
                </li>
              ))}
            </ol>,
          )}

          {part(
            "bench",
            "col-start-2 row-start-3",
            <div className="grid grid-cols-9 gap-1">
              {Array.from({ length: 9 }, (_, i) => {
                const unit = screen.bench[i];
                const slot = "relative aspect-square overflow-hidden rounded-md bg-ink/[0.08]";
                if (!unit) return <span key={i} className={slot} />;
                return (
                  <HoverCard key={i} card={<UnitInfo unit={unit} />} className={slot}>
                    <UnitPortrait unit={unit} sizes="128px" className="absolute inset-0" />
                    <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[unit.cost] ?? "bg-cost-1"}`} />
                  </HoverCard>
                );
              })}
            </div>,
          )}

          <div className="col-span-3 row-start-4 grid grid-cols-[10rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
            {part(
              "gold",
              "col-start-2 row-start-1 justify-self-center",
              <div className="flex items-center gap-3 text-sm font-bold">
                <span className="flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1 font-display text-base text-accent">
                  <CoinIcon size={16} />
                  {screen.gold}
                </span>
                <span className="rounded-full bg-paper/80 px-3 py-1 text-retry">{screen.winStreak} wins in a row</span>
              </div>,
            )}
            {part(
              "level",
              "col-start-1 row-start-2",
              <div className="flex h-full flex-col gap-1.5">
                <div className="rounded-md bg-paper/80 px-2.5 py-1">
                  <p className="text-sm font-bold">Lvl. {screen.level}</p>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink/15">
                    <span className="block h-full w-2/5 rounded-full bg-sky" />
                  </span>
                </div>
                <span className="flex flex-1 items-center justify-between rounded-md bg-sky-tint px-2.5 py-1.5 text-sm font-bold ring-1 ring-sky/50">
                  Buy XP
                  <Cost value={screen.costs.xp} />
                </span>
                <span className="flex flex-1 items-center justify-between rounded-md bg-accent-tint px-2.5 py-1.5 text-sm font-bold ring-1 ring-accent/50">
                  Reroll
                  <Cost value={screen.costs.reroll} />
                </span>
              </div>,
            )}
            {part(
              "shop",
              "col-start-2 row-start-2",
              <div className="grid grid-cols-5 gap-1.5">
                {screen.shop.map((unit) => (
                  <ShopCard key={unit.id} unit={unit} />
                ))}
              </div>,
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm text-ink-muted">
        A made-up moment, drawn with real units from the current set. Point at a unit, a trait or an item to read
        about it.
      </p>
    </div>
  );
}

/** One part of the picture: a click target with an outline when picked. */
function Part({
  id,
  picked,
  onPick,
  className,
  children,
}: {
  id: ScreenAreaId;
  picked: ScreenAreaId;
  onPick: (id: ScreenAreaId) => void;
  className: string;
  children: ReactNode;
}) {
  const on = id === picked;
  return (
    <div
      onClick={() => onPick(id)}
      className={`relative cursor-pointer rounded-lg p-1.5 transition-shadow duration-200 ${className} ${
        on ? "bg-accent/10 ring-2 ring-accent" : "hover:ring-1 hover:ring-ink/40"
      }`}
    >
      {on && (
        <span className="absolute -top-2.5 left-2 z-20 rounded-full bg-accent px-2 py-px text-xs font-bold whitespace-nowrap text-on-accent">
          {SCREEN_AREAS[id].label}
        </span>
      )}
      {children}
    </div>
  );
}

function Cost({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-1 font-display text-accent">
      <CoinIcon size={13} />
      {value}
    </span>
  );
}

/** A unit as the shop offers it: picture, traits, name and cost, edged in its cost colour. */
function ShopCard({ unit }: { unit: UnitView }) {
  return (
    <HoverCard card={<UnitInfo unit={unit} />} className="relative overflow-hidden rounded-md bg-paper">
      <span className="relative block aspect-[16/10]">
        {unit.splashUrl && (
          <Image src={unit.splashUrl} alt="" fill sizes="256px" quality={90} className="object-cover object-[70%_20%]" />
        )}
        <span className="absolute inset-0 bg-gradient-to-r from-paper/85 via-paper/20 to-transparent" />
        <span className="absolute top-1 left-1.5 text-[0.6875rem] leading-tight font-bold">
          {unit.traits.slice(0, 3).map((trait) => (
            <span key={trait.id} className="block">
              {trait.name}
            </span>
          ))}
        </span>
      </span>
      <span className={`flex items-center justify-between gap-1 px-1.5 py-0.5 text-xs font-bold text-on-accent ${COST_FILL[unit.cost] ?? "bg-cost-1"}`}>
        <span className="truncate">{unit.name}</span>
        <span className="flex shrink-0 items-center gap-0.5">
          <CoinIcon size={11} />
          {unit.cost}
        </span>
      </span>
    </HoverCard>
  );
}
