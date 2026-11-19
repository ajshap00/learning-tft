import type { ReactNode } from "react";
import { ItemArt, ItemFrame } from "@/components/game/ItemIcon";
import { StarMark } from "@/components/game/StarMark";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { PictureLabel } from "@/components/lesson/visuals/Stage";
import { TraitBadge } from "@/components/game/TraitBadge";
import type { FigureItem, FigureTrait, FigureUnit, FigureView } from "@/lib/lessons/figure-resolve";
import type { TraitTier } from "@/lib/sets/tiers";

/*
 * Small pieces the card figures share: a unit's face in its cost frame with
 * its stars, held items and a short note; an item's icon; the plus, equals
 * and arrow marks between them. Used by the figure kinds (client
 * components); the faces use components/game/UnitPortrait with plain
 * picture fields, so no unit card (and none of its data) reaches the page.
 */

/** An item's icon at a fixed size, with the frame its kind wears in the game. */
export function ItemPic({ item, size }: { item: FigureItem; size: number }) {
  const box = { width: size, height: size };
  return (
    <span title={item.name} style={box} className="relative inline-flex shrink-0 rounded-md shadow-game-lift ring-1 ring-game-deep">
      <ItemArt src={item.imageUrl} size={size} quality={size > 40 ? 90 : 75} />
      <ItemFrame category={item.category} unframed={item.unframedIcon} />
    </span>
  );
}

/* `width` is the tile's least width; a name's longest word widens it (up to 6rem), so names show in full and wrap at spaces. */
const FACE_SIZE = {
  sm: { box: "size-10", px: "40px", width: "min-w-12" },
  md: { box: "size-12 sm:size-14", px: "56px", width: "min-w-16" },
  lg: { box: "size-16 sm:size-[4.5rem]", px: "72px", width: "min-w-20" },
} as const;

/** A unit as a figure shows it: face in its cost frame, stars on top, items along the bottom, then its name (never cut short) and a note. */
export function FaceTile({ unit, size = "md", name = true, dim = false }: { unit: FigureUnit; size?: keyof typeof FACE_SIZE; name?: boolean; dim?: boolean }) {
  const s = FACE_SIZE[size];
  const items = unit.items ?? [];
  return (
    <span className={`flex w-min max-w-24 ${s.width} shrink-0 flex-col items-center text-center`}>
      <span className={`relative ${unit.lit ? "rounded-game-sm ring-2 ring-accent ring-offset-2 ring-offset-game-deep" : ""}`}>
        <UnitPortrait unit={unit.face} card={false} sizes={s.px} quality={75} edge dim={dim} className={`${s.box} rounded-game-sm`} />
        {unit.stars >= 2 && (
          <span className="absolute inset-x-0 -top-2 flex justify-center text-xs">
            <StarMark stars={unit.stars} />
          </span>
        )}
        {items.length > 0 && (
          <span className="absolute inset-x-0 -bottom-2.5 flex justify-center gap-0.5">
            {items.slice(0, 3).map((item, i) => (
              <ItemPic key={`${item.name}-${i}`} item={item} size={size === "lg" ? 20 : 16} />
            ))}
          </span>
        )}
      </span>
      {name && <span className={`w-full text-xs leading-tight font-bold text-balance break-words text-ink ${items.length > 0 ? "mt-3.5" : "mt-1.5"}`}>{unit.face.name}</span>}
      {unit.note && <span className="mt-0.5 text-xs leading-tight text-ink-muted">{unit.note}</span>}
    </span>
  );
}

/** A plus, equals or arrow between pictures. */
export function Mark({ children }: { children: ReactNode }) {
  return <span className="shrink-0 px-0.5 font-display text-xl leading-none text-ink-muted">{children}</span>;
}

/** An arrow pointing right, for "becomes". */
export function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" className="shrink-0 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

/** A small label inside a figure ("Board", "Bench"). */
export function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`text-xs font-bold tracking-wide text-ink-muted uppercase ${className}`}>{children}</span>;
}

/**
 * The frame every card figure shares. Game pictures carry the "Picture of
 * the game" label and sit on the game's dark ground (the board on the
 * arena); a checklist is the site's own tile and has no label. The drawing
 * is decoration for sighted readers: its words are the alt text, read out
 * instead. It rises in a moment after the card slides in (no motion under
 * reduced motion).
 */
export function FigureFrame({ view, children }: { view: FigureView; children: ReactNode }) {
  const ground = view.kind === "checklist" ? "bg-sunken" : view.kind === "board" ? "arena" : "bg-game-deep/70";
  return (
    <figure className="m-0 min-w-0 animate-rise [animation-delay:80ms]">
      {view.label && <PictureLabel text={view.label} />}
      <div aria-hidden="true" className={`rounded-control p-3 sm:p-4 ${ground}`}>
        {children}
      </div>
      <figcaption className="sr-only">{view.alt}</figcaption>
    </figure>
  );
}

/** A board's trait pills (an inactive trait shows its next step). `className` sets the list's container-query layout. */
export function TraitPillList({ traits, className }: { traits: { trait: FigureTrait; count: number; tier: TraitTier }[]; className: string }) {
  return (
    <ul className={`m-0 flex list-none flex-wrap justify-center gap-1.5 p-0 ${className}`}>
      {traits.map(({ trait, count, tier }) => (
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
  );
}
