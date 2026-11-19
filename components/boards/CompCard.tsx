"use client";

import Image from "next/image";
import { useId, useState, type MouseEvent } from "react";
import { COST_RING, UnitPortrait } from "@/components/game/UnitPortrait";
import type { BoardTile } from "@/lib/boards/filters";
import { artFocus, focusStyle } from "@/lib/sets/art-focus";
import { badgeClass } from "@/components/ui/Badge";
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
 * fixed order packed from the bottom, so the name sits right on top of the
 * play style (owner, 2026-11-15): our name, the play style, difficulty ·
 * version count, then up to five main units' faces with thin cost-coloured
 * rings. What the board cannot be played without (lib/boards/requirements:
 * a required emblem, or a special item) shows as the item's own picture in
 * the art's top-right corner, ringed and lit in pink so it pops on any art
 * (owner, 2026-11-19: "a picture of the emblem highlighted in the top right
 * corner"), stacked when there are several; pointing at one shows its name, and
 * screen readers hear "Requires …" in the link's description. A face grows a little and names its
 * unit on hover or a tap; keyboard and screen-reader users get the names in
 * the tile link's description instead ("With Taric, Lillia, …"), so the faces
 * are no extra tab stops (audit B-13). No numbers (owner, 2026-11-15:
 * board statistics are internal only); the tier shows as the section the
 * tile sits in. In the Meta row (`place`) a Meta violet badge in the art's top-left
 * corner shows the tile's place, 1 first: the order only, never a number
 * behind it (the list is an `<ol>`, so screen readers hear the place).
 *
 * The whole tile opens the board: one link laid over it (`data-tile`, which
 * the page uses to put focus back on close), with the faces as small buttons
 * above it (pointer only). `onIntent` runs when a pointer or focus reaches
 * the link, so the page can start loading the board before the click. A lift, a lit edge, a slow art zoom (1.03) and a low light in the carry's damage colour on hover (the gloss finish); the same lift and edge
 * as a focus ring; a press settles it. All instant under reduced motion.
 */
export function CompCard({
  record,
  versions = 0,
  eager = false,
  place,
  href,
  onOpen,
  onIntent,
}: {
  record: BoardTile;
  versions?: number;
  /** On the first screen (the page's first tiles): the art loads at once, at high priority, as the page's largest picture. */
  eager?: boolean;
  /** Its place in the Meta row (1 first); absent elsewhere. */
  place?: number;
  href: string;
  onOpen: (e: MouseEvent<HTMLAnchorElement>) => void;
  onIntent?: () => void;
}) {
  const { carry } = record;
  const nameId = useId();
  const factsId = useId();
  const reqId = useId();
  const unitsId = useId();
  const [named, setNamed] = useState<string | null>(null);
  const requires = record.requires?.length ? record.requires : null;
  const faces = record.core.slice(0, MAX_FACES);
  // The art: centred on the unit, its face (a zoomed entry) lifted to the top fifth, clear of a two-line name (audit B-11).
  const crop = focusStyle(artFocus(carry.id, "splash"), { imageAspect: 2, target: { x: 0.5, y: 0.2 }, fallback: "50% 12%" });
  return (
    <div className="group/tile relative w-full min-w-0">
      {/*
        The hover light under the tile (outside its clip): the hover elevation plus a low glow in the carry's damage
        colour (warm for attack damage, cool for ability power; none for hybrid or unknown). A layer of its own that
        fades its opacity and rises with the tile, so no box-shadow ever transitions.
      */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-card opacity-0 transition-[opacity,translate] duration-fast ease-snap group-hover/tile:-translate-y-0.5 group-hover/tile:opacity-100 group-has-[a:focus-visible]/tile:-translate-y-0.5 group-has-[a:focus-visible]/tile:opacity-100 group-has-[a:active]/tile:translate-y-0 motion-reduce:transition-none ${
          record.carryDamage === "attack"
            ? "shadow-[var(--shadow-elevation-hover),var(--shadow-halo-attack)]"
            : record.carryDamage === "magic"
              ? "shadow-[var(--shadow-elevation-hover),var(--shadow-halo-magic)]"
              : "shadow-elevation-hover"
        }`}
      />
      <div className="gloss aspect-square w-full min-w-0 overflow-hidden rounded-card bg-surface ring-1 ring-transparent transition-[translate,background-color] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-raised hover:ring-line-strong has-[a:active]:translate-y-0 has-[a:focus-visible]:-translate-y-0.5 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-focus motion-reduce:transition-none">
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
                loading={eager ? "eager" : undefined}
                fetchPriority={eager ? "high" : undefined}
                sizes="(min-width: 1280px) 400px, (min-width: 1024px) 480px, (min-width: 640px) 62vw, (min-width: 340px) 90vw, 180vw"
                style={{ objectPosition: crop.objectPosition }}
                className="object-cover transition-transform duration-slow ease-glide group-hover/tile:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/tile:scale-100"
              />
            ) : (
              <UnitPortrait unit={carry} card={false} sizes="220px" className="absolute inset-0 size-full" />
            )}
          </span>
          {/* The same fade on every tile: solid under the words, clear over the upper art. */}
          {/* Phones: a lower fade over the shorter word block, so the face band stays clear. */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface from-25% via-surface/85 via-45% to-transparent to-68% transition-colors duration-fast group-hover/tile:from-raised group-hover/tile:via-raised/85 sm:from-30% sm:via-50% sm:to-78%" />
        </span>

        {/* Its place in the Meta row: the Meta violet badge on the picture's dark backing (the list is numbered for screen readers). */}
        {place !== undefined && (
          <span aria-hidden="true" className={`${badgeClass("meta", true)} tabular pointer-events-none absolute top-2.5 left-2.5 z-[2] sm:top-3 sm:left-3`}>
            #{place}
          </span>
        )}

        {/* The link over the whole tile; the words below are read as its name and description. */}
        <a
          href={href}
          onClick={onOpen}
          onPointerEnter={onIntent}
          onFocus={onIntent}
          onTouchStart={onIntent}
          data-tile={record.cardId ?? record.id}
          aria-labelledby={nameId}
          aria-describedby={[requires ? reqId : "", factsId, faces.length > 0 ? unitsId : ""].filter(Boolean).join(" ")}
          className="absolute inset-0 z-[1] rounded-card outline-none"
        >
          {/*
            What it requires, in the art's top-right corner (clear of the Meta place badge, top left): each item's picture
            on a dark disc, ringed and lit in pink. Inside the link, so a click on it still opens the board; pointing at
            one names it. Screen readers get "Requires …" from the link's description instead.
          */}
          {requires && (
            <span aria-hidden="true" className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1.5 sm:top-3 sm:right-3">
              {requires.map((r) => (
                <span key={r.name} className="group/req relative grid size-8 place-items-center rounded-full bg-sunken shadow-halo-pink ring-2 ring-primary sm:size-10">
                  {r.icon ? (
                    <Image src={r.icon} alt="" width={40} height={40} sizes="(min-width: 640px) 40px, 32px" quality={90} className="size-full rounded-full" />
                  ) : (
                    <span className="text-small font-bold text-ink">{r.name.charAt(0)}</span>
                  )}
                  {/* Its name beside it, over the art (a long name wraps instead of running off the tile or over the words). */}
                  <span className="pointer-events-none absolute top-1/2 right-full mr-2 w-max max-w-28 -translate-y-1/2 rounded-control bg-paper px-1.5 py-0.5 text-right text-small font-bold text-ink opacity-0 shadow-lift transition-opacity duration-fast group-hover/req:opacity-100 motion-reduce:transition-none">
                    {r.name}
                  </span>
                </span>
              ))}
            </span>
          )}
        </a>

        {/*
          The words, on a scrim of their own (`before:`): the tile's colour under the whole word block, fading out just
          above it, so the name reads on the brightest art (at least 4.5:1) while the art above the words stays clear.
          Its bottom corners follow the art frame's, so the tile's own edge never shows through on hover.
        */}
        <span className="pointer-events-none absolute inset-x-1 bottom-1 z-[2] flex flex-col px-1.5 pb-2 [--fade:0.75rem] before:absolute before:inset-x-0 before:top-[calc(var(--fade)*-1)] before:bottom-0 before:-z-10 before:rounded-b-[calc(var(--radius-card)-0.25rem)] before:bg-surface/80 before:transition-colors before:duration-fast before:content-[''] before:[mask-image:linear-gradient(to_top,#000_calc(100%-var(--fade)),transparent)] group-hover/tile:before:bg-raised/80 sm:inset-x-1.5 sm:bottom-1.5 sm:px-3 sm:pb-3 sm:[--fade:1.25rem] sm:before:rounded-b-[calc(var(--radius-card)-0.375rem)] motion-reduce:before:transition-none">
          {/* What it requires, for screen readers (the corner pictures are hidden from them). */}
          {requires && (
            <span id={reqId} className="sr-only">
              Requires {requires.map((r) => r.name).join(" and ")}.
            </span>
          )}
          {/* Our name, right on top of the play style, never floating mid-art (owner, 2026-11-15). */}
          <span id={nameId} className="line-clamp-2 text-sm leading-tight font-bold text-ink [text-shadow:0_1px_3px_rgb(0_0_0/0.85)] sm:text-lg">
            {record.name}
          </span>
          <span id={factsId} className="flex flex-col">
            {/* Play style, then difficulty and the version count: each on one line, so no tile wraps taller than its row. */}
            <span className="mt-0.5 truncate text-small leading-tight font-bold whitespace-nowrap text-ink sm:mt-1">
              {record.style.name}
              <span className="sr-only">. </span>
            </span>
            {/* The difficulty never shrinks; on a narrow tile the version count gives way first. */}
            <span className="mt-0.5 flex h-5 min-w-0 items-center gap-1 overflow-hidden text-small leading-5 whitespace-nowrap text-ink-muted sm:gap-1.5">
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
          {faces.length > 0 && <span id={unitsId} className="sr-only">With {faces.map((u) => u.name).join(", ")}.</span>}
          {faces.length > 0 && (
            // Pointer only: the names are in the link's description above, so the row is hidden from screen readers and skipped by Tab.
            <span aria-hidden="true" className="pointer-events-auto mt-1.5 flex items-center gap-1.5 sm:mt-1">
              {faces.map((u, i) => {
                const on = named === u.id;
                // Edge faces anchor their name to the near side, so it stays inside the tile.
                const side = i === 0 ? "left-0" : i >= faces.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
                return (
                  <button
                    key={u.id}
                    type="button"
                    tabIndex={-1}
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
                      className={`pointer-events-none absolute bottom-full mb-1.5 ${side} rounded-control bg-paper px-1.5 py-0.5 text-small font-bold whitespace-nowrap text-ink opacity-0 shadow-lift transition-opacity duration-fast group-hover/face:opacity-100 group-focus-visible/face:opacity-100 group-data-on/face:opacity-100 motion-reduce:transition-none`}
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
    </div>
  );
}
