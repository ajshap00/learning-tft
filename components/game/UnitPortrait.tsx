"use client";

import Image from "next/image";
import { useState } from "react";
import { artFocus, focusStyle } from "@/lib/sets/art-focus";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { HoverCard, useHoverScope } from "./HoverCard";
import { UnitInfo } from "./InfoCards";

/** The game outlines a unit by what it costs: 1 grey, 2 green, 3 blue, 4 purple, 5 gold. */
export const COST_FILL: Record<number, string> = {
  1: "bg-cost-1",
  2: "bg-correct",
  3: "bg-sky",
  4: "bg-cost-4",
  5: "bg-accent",
};

/** The same cost colours as an outline. */
export const COST_RING: Record<number, string> = {
  1: "ring-cost-1",
  2: "ring-correct",
  3: "ring-sky",
  4: "ring-cost-4",
  5: "ring-accent",
};

export type PortraitUnit = Pick<UnitView, "cost" | "portraitUrl" | "splashUrl"> & { name?: string; id?: string };

/** A full catalogue unit (enough for its card), as opposed to just a face. */
export function isUnitView(unit: PortraitUnit): unit is UnitView {
  const u = unit as Partial<UnitView>;
  return typeof u.id === "string" && typeof u.name === "string" && Array.isArray(u.traits) && "ability" in u;
}

/**
 * A unit's face, used by every game picture and the cheat sheet: the square
 * portrait when the set has it (256px source), else the wide picture cropped
 * toward the face. It fills a box the caller sizes with `className`. `sizes`
 * is the box's CSS width (the browser doubles it itself on 2x screens), so a
 * phone never downloads a bigger file than it shows. `quality` stays 90 for
 * big faces; small ones (about 48px or less) pass 75, which looks the same at
 * that size for a third of the bytes. `edge` adds the cost-coloured outline;
 * `dim` greys it out.
 *
 * Given a full catalogue unit, the portrait opens the unit's card (hover,
 * keyboard focus, a tap) on its own, so no picture of a unit is dead. It
 * stays plain where a card would not fit: inside something that already
 * opens a card, inside an open card (it shows the name as a tooltip), inside
 * a button or link, or with `card={false}`. `items` adds the held items to
 * the card. When the picture is missing or fails to load, the box shows the
 * unit's initial instead of staying empty.
 */
export function UnitPortrait({
  unit,
  sizes,
  className = "",
  edge = false,
  dim = false,
  card = true,
  items,
  label,
  keyboard = true,
  quality = 90,
}: {
  /** 90 for big faces; 75 for small ones, where it looks the same (next.config.ts allows only these two). */
  quality?: 75 | 90;
  /** False: the card opens on hover and tap only (a picture whose words are given elsewhere, hidden from screen readers). */
  keyboard?: boolean;
  /** Spoken name when it takes focus (default: name and cost). */
  label?: string;
  unit: PortraitUnit;
  sizes: string;
  className?: string;
  edge?: boolean;
  dim?: boolean;
  /** False keeps it a plain picture (the caller opens the card itself). */
  card?: boolean;
  items?: ItemView[];
}) {
  const scope = useHoverScope();
  const ring = edge ? `ring-2 ${COST_RING[unit.cost] ?? "ring-cost-1"}` : "";
  const src = unit.portraitUrl ?? unit.splashUrl;
  // The picture fills the box, so the box must be positioned; callers may place it absolutely.
  const position = className.split(/\s+/).includes("absolute") ? "" : "relative";
  const box = `${position} block overflow-hidden bg-sunken ${ring} ${className}`;
  const [failed, setFailed] = useState<string | null>(null);
  const face =
    src && failed !== src ? (
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        quality={quality}
        onError={() => setFailed(src)}
        // Where the unit is in this picture (data/sets/art-focus.json): one fix for every portrait of it in the app.
        style={unit.portraitUrl ? focusStyle(artFocus(unit.id, "portrait"), { imageAspect: 1 }) : focusStyle(artFocus(unit.id, "splash"), { imageAspect: 2, fallback: "76% 30%" })}
        className={`object-cover transition-[filter] duration-base ${dim ? "grayscale" : ""}`}
      />
    ) : unit.name ? (
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-[1.1em] text-ink-muted">
        {unit.name.charAt(0)}
      </span>
    ) : null;
  const view = card && isUnitView(unit) ? unit : null;
  if (!view || scope !== "none") {
    return (
      <span className={box} title={scope === "card" && view ? view.name : undefined}>
        {face}
      </span>
    );
  }
  return (
    <HoverCard
      as="span"
      shy
      focusable={keyboard ? "auto" : false}
      label={label ?? (view.cost > 0 ? `${view.name}, ${view.cost}-cost` : view.name)}
      className={box}
      card={() => <UnitInfo unit={view} items={items} />}
    >
      {face}
    </HoverCard>
  );
}
