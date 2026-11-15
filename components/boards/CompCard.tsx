"use client";

import Image from "next/image";
import { useId, useState, type MouseEvent } from "react";
import { COST_RING, UnitPortrait } from "@/components/game/UnitPortrait";
import type { BoardTile } from "@/lib/boards/filters";
import { artFocus, focusStyle } from "@/lib/sets/art-focus";
import { DifficultyChip } from "./DifficultyChip";

/** Faces in the tile's units row, after the carry (the art). */
const MAX_FACES = 5;

/**
 * One board on the Boards page's grid: a square tile (owner, 2026-11-15: "a
 * browsable collection, not a catalog of banners"; one 1:1 ratio at every
 * size, the grid adds columns instead of stretching tiles).
 *
 * The carry's art fills a square framed inside the tile (a thin lit edge,
 * never a full-width banner), cropped so the unit itself is centred
 * (data/sets/art-focus.json through lib/sets/art-focus; `object-cover`, never
 * stretched), under the same dark fade on every tile. On the fade, in one
 * fixed order with every row's space kept even when it is empty, so titles
 * and rows line up across a grid row: our name (two lines kept), the
 * requirement badges with the item's own picture (lib/boards/requirements),
 * the play style, difficulty · version count, then up to five main units'
 * faces with thin cost-coloured rings. A face grows a little and names its
 * unit on hover, keyboard focus or a tap. No numbers (owner, 2026-11-15:
 * board statistics are internal only); the tier shows as the section the
 * tile sits in.
 *
 * The whole tile opens the board: one link laid over it (`data-tile`, which
 * the page uses to put focus back on close), with the faces as small buttons
 * above it. A lift, a lit edge and a slow art zoom on hover; the same edge
 * as a focus ring; a press settles it. All instant under reduced motion.
 */
export function CompCard({ record, versions = 0, href, onOpen }: { record: BoardTile; versions?: number; href: string; onOpen: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  const { carry } = record;
  const nameId = useId();
  const factsId = useId();
  const [named, setNamed] = useState<string | null>(null);
  const requires = record.requires?.length ? record.requires : null;
  const faces = record.core.slice(0, MAX_FACES);
  // The art: centred on the unit, its face kept in the upper part the fade leaves clear.
  const crop = focusStyle(artFocus(carry.id, "splash"), { imageAspect: 2, target: { x: 0.5, y: 0.3 }, fallback: "50% 12%" });
  return (
    <div className="group/tile relative aspect-square w-full min-w-0 overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-transparent transition-[translate,box-shadow,background-color] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-raised hover:shadow-lift hover:ring-line-strong has-[a:active]:translate-y-0 has-[a:active]:shadow-card has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* The art, framed inside the tile. */}
      <span className="absolute inset-1 overflow-hidden rounded-[calc(var(--radius-card)-0.25rem)] bg-sunken sm:inset-1.5 sm:rounded-[calc(var(--radius-card)-0.375rem)]">
        <span className="absolute inset-0" style={{ transform: crop.transform, transformOrigin: crop.transformOrigin }}>
          {carry.splashUrl ? (
            // The splash is 2:1 (1024x512) and the frame square, so the crop uses the picture's height: `sizes`
            // asks for twice the frame's width, or the browser fetches half the pixels the frame shows.
            <Image
              src={carry.splashUrl}
              alt=""
              fill
              quality={90}
              sizes="(min-width: 1280px) 400px, (min-width: 1024px) 480px, (min-width: 640px) 62vw, (min-width: 340px) 90vw, 180vw"
              style={{ objectPosition: crop.objectPosition }}
              className="object-cover transition-transform duration-slow ease-glide group-hover/tile:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover/tile:scale-100"
            />
          ) : (
            <UnitPortrait unit={carry} card={false} sizes="220px" className="absolute inset-0 size-full" />
          )}
        </span>
        {/* The same fade on every tile: solid under the words, clear over the upper art. */}
        {/* Phones: a lower fade over the shorter word block, so the face band stays clear. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface from-25% via-surface/85 via-45% to-transparent to-68% transition-colors duration-fast group-hover/tile:from-raised group-hover/tile:via-raised/85 sm:from-30% sm:via-50% sm:to-78%" />
      </span>

      {/* The link over the whole tile; the words below are read as its name and description. */}
      <a href={href} onClick={onOpen} data-tile={record.cardId ?? record.id} aria-labelledby={nameId} aria-describedby={factsId} className="absolute inset-0 z-[1] rounded-card outline-none" />

      <span className="pointer-events-none absolute inset-x-1 bottom-1 z-[2] flex flex-col px-1.5 pb-2 sm:inset-x-1.5 sm:bottom-1.5 sm:px-3 sm:pb-3">
        {/* Two lines kept for the name, the last line at the same height on every tile. */}
        <span id={nameId} className="flex min-h-[2lh] items-end text-[0.8125rem] leading-tight font-bold text-ink [text-shadow:0_1px_3px_rgb(0_0_0/0.85)] sm:text-lg">
          <span className="line-clamp-2">{record.name}</span>
        </span>
        <span id={factsId} className="flex flex-col">
          {/* Requirement badges: the item's picture and name, a pink edge, so they never read as plain facts.
              Phones keep the row only when there is a badge: two tiles a row need no line-up, and the art needs the room. */}
          <span className={`mt-1 h-5 min-w-0 gap-1 overflow-hidden ${requires ? "flex" : "hidden sm:flex"}`}>
            {requires?.map((r) => (
              <span key={r.name} className="inline-flex h-5 min-w-0 shrink items-center gap-1 rounded-full bg-primary/15 pr-2 pl-0.5 text-[0.6875rem] leading-none font-bold text-primary ring-1 ring-primary/50">
                {r.icon ? <Image src={r.icon} alt="" width={16} height={16} sizes="16px" quality={90} className="size-4 shrink-0 rounded-full" /> : null}
                <span className="sr-only">Requires </span>
                <span className="truncate">{r.name}</span>
              </span>
            ))}
          </span>
          {/* Play style, then difficulty and the version count: each on one line, so no tile wraps taller than its row. */}
          <span className="mt-0.5 truncate text-xs leading-tight font-bold whitespace-nowrap text-ink sm:mt-1 sm:text-sm">{record.style.name}</span>
          {/* The difficulty never shrinks; on a narrow tile the version count gives way first. */}
          <span className="mt-0.5 flex h-4 min-w-0 items-center gap-[3px] overflow-hidden text-[0.6875rem] leading-4 whitespace-nowrap text-ink-muted sm:h-5 sm:gap-1.5 sm:text-xs">
            {record.difficulty && (
              <span className="shrink-0">
                <DifficultyChip difficulty={record.difficulty} bare />
              </span>
            )}
            {versions > 1 && (
              <>
                {record.difficulty && <span aria-hidden="true">·</span>}
                <span className="min-w-0 truncate">{versions} versions</span>
              </>
            )}
          </span>
        </span>
        {faces.length > 0 && (
          <span className="pointer-events-auto mt-1.5 flex items-center gap-1.5 sm:mt-1">
            {faces.map((u, i) => {
              const on = named === u.id;
              // Edge faces anchor their name to the near side, so it stays inside the tile.
              const side = i === 0 ? "left-0" : i >= faces.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <button
                  key={u.id}
                  type="button"
                  aria-label={u.name}
                  data-on={on || undefined}
                  onClick={() => setNamed(on ? null : u.id)}
                  onBlur={() => setNamed((n) => (n === u.id ? null : n))}
                  className="group/face relative size-5 shrink-0 cursor-default rounded-full transition-transform duration-fast ease-snap outline-none before:absolute before:-inset-x-[3px] before:-inset-y-1.5 before:content-[''] hover:z-10 hover:scale-125 focus-visible:z-10 focus-visible:scale-125 focus-visible:ring-2 focus-visible:ring-focus data-on:z-10 data-on:scale-125 motion-reduce:transition-none sm:size-7 sm:before:hidden"
                >
                  {/* Phones: an unseen 26 x 32 px tap area round the 20 px face, out to the gaps' middles. */}
                  <UnitPortrait unit={u} card={false} keyboard={false} sizes="(min-width: 640px) 28px, 20px" quality={90} className={`size-full rounded-full ring-1 ${COST_RING[u.cost] ?? "ring-cost-1"}`} />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-full mb-1.5 ${side} rounded-control bg-paper px-1.5 py-0.5 text-[0.6875rem] font-bold whitespace-nowrap text-ink opacity-0 shadow-lift transition-opacity duration-fast group-hover/face:opacity-100 group-focus-visible/face:opacity-100 group-data-on/face:opacity-100 motion-reduce:transition-none`}
                  >
                    {u.name}
                  </span>
                </button>
              );
            })}
          </span>
        )}
      </span>
    </div>
  );
}
