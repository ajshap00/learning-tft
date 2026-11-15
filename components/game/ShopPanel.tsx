"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { CoinIcon } from "@/components/lesson/icons";
import type { UnitView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ChevronsUpIcon, CostShape, FlameIcon, RerollIcon } from "./icons";
import { UnitInfo } from "./InfoCards";
import { TraitHex } from "./TraitBadge";
import { FRAMES, usePlayOnMount, usePlayOnChange } from "./motion";
import { COST_RING } from "./UnitPortrait";
import { artFocus, focusStyle } from "@/lib/sets/art-focus";

/*
 * The parts of the shop bar at the bottom of the game screen picture, drawn
 * the way the game draws them (a picture of the game, so the game's look is
 * the point here): the level box with Buy XP (teal) and Reroll (amber), the
 * shop odds pips, the gold tab with the streak, and five unit cards with
 * their art, traits and a name bar in the cost colour. GameScreen lays them
 * out on the panel and makes each one a pickable part; lesson pictures reuse
 * the level box, the odds and single cards.
 */

/** Cost colours as text (1 grey, 2 green, 3 blue, 4 purple, 5 gold), for the odds pips. */
const COST_TEXT: Record<number, string> = { 1: "text-cost-1", 2: "text-correct", 3: "text-sky", 4: "text-cost-4", 5: "text-accent" };

/** Deep cost shades behind the name on a shop card (cream text stays readable on all five). */
const COST_DEEP: Record<number, string> = {
  1: "from-cost-1-deep",
  2: "from-cost-2-deep",
  3: "from-cost-3-deep",
  4: "from-cost-4-deep",
  5: "from-cost-5-deep",
};

/** A soft glow in the card's cost colour while it is pointed at or focused. */
const COST_GLOW: Record<number, string> = {
  1: "hover:shadow-[0_12px_22px_-10px_var(--color-cost-1)] has-focus-visible:shadow-[0_12px_22px_-10px_var(--color-cost-1)]",
  2: "hover:shadow-[0_12px_22px_-10px_var(--color-correct)] has-focus-visible:shadow-[0_12px_22px_-10px_var(--color-correct)]",
  3: "hover:shadow-[0_12px_22px_-10px_var(--color-sky)] has-focus-visible:shadow-[0_12px_22px_-10px_var(--color-sky)]",
  4: "hover:shadow-[0_12px_22px_-10px_var(--color-cost-4)] has-focus-visible:shadow-[0_12px_22px_-10px_var(--color-cost-4)]",
  5: "hover:shadow-[0_12px_22px_-10px_var(--color-accent)] has-focus-visible:shadow-[0_12px_22px_-10px_var(--color-accent)]",
};

/** Raised tab shape: slanted sides, wider at the bottom. */
const TAB = "polygon(0.7rem 0, calc(100% - 0.7rem) 0, 100% 100%, 0 100%)";

/** A number that gives a small lift and swell when it changes (gold, level, experience). Still under reduced motion. */
function Ticker({ value, className = "" }: { value: string | number; className?: string }) {
  const ref = usePlayOnChange<HTMLSpanElement, string | number>(value, FRAMES.tick, { speed: "move", id: "tick" });
  return (
    <span ref={ref} className={`inline-block tabular ${className}`}>
      {value}
    </span>
  );
}

/** Gold spent or gained floats up off the gold tab ("−4", "+3"), then fades. Nothing under reduced motion. */
function GoldChange({ gold }: { gold: number }) {
  const [seen, setSeen] = useState({ gold, change: 0, n: 0 });
  if (seen.gold !== gold) setSeen({ gold, change: gold - seen.gold, n: seen.n + 1 });
  return seen.n > 0 && seen.change !== 0 ? <GoldFloat key={seen.n} change={seen.change} /> : null;
}

const FLOAT: Keyframe[] = [
  { opacity: 0, transform: "translateY(6px)" },
  { opacity: 1, transform: "translateY(0)", offset: 0.2 },
  { opacity: 1, offset: 0.65 },
  { opacity: 0, transform: "translateY(-18px)" },
];

function GoldFloat({ change }: { change: number }) {
  const ref = usePlayOnMount<HTMLSpanElement>(FLOAT, { ms: 900, id: "gold-float" });
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 font-display text-base leading-none whitespace-nowrap opacity-0 [text-shadow:0_1px_2px_rgb(0_0_0/0.9)] ${
        change < 0 ? "text-game-short" : "text-game-tier-gold"
      }`}
    >
      {change > 0 ? `+${change}` : `−${-change}`}
    </span>
  );
}

/** A gold price: coin and number, red-pink when you cannot pay it. */
function Price({ value, short = false }: { value: number; short?: boolean }) {
  return (
    <span
      className={`flex items-center gap-1 text-xs font-extrabold tabular ${short ? "-mx-1 rounded-full bg-game-deep px-1 text-game-short" : "text-accent"}`}
    >
      <CoinIcon size={12} />
      {value}
      <span className="sr-only"> gold{short ? ", not enough gold" : ""}</span>
    </span>
  );
}

/**
 * The level box: "Lvl 6" with the experience as "12/20" and a slim bar, then
 * Buy XP (teal, with the experience glyph) and Reroll (amber, with the
 * refresh glyph), each with its gold cost. With `gold` the costs turn
 * red-pink and the buttons switch off when you cannot pay; `atTop` switches
 * Buy XP off at the highest level. In the game screen picture's one-column
 * layout (narrower than 64rem) the experience bar runs across the top with the
 * two buttons side by side under it.
 */
export function LevelBox({
  level,
  xpText,
  xpShare,
  xpCost,
  rerollCost,
  onBuyXp,
  onReroll,
  gold,
  atTop = false,
}: {
  level: number;
  /** "12/20", or "max" at the top level. */
  xpText: string;
  xpShare: number;
  xpCost: number;
  rerollCost: number;
  onBuyXp?: () => void;
  onReroll?: () => void;
  /** Gold in hand, to show what you cannot afford. */
  gold?: number;
  atTop?: boolean;
}) {
  return (
    <div className="flex h-full flex-col gap-1.5 @max-5xl/screen:grid @max-5xl/screen:grid-cols-2">
      <div className="rounded-game game-well px-2 pt-1 pb-1.5 @max-5xl/screen:col-span-2 shadow-game-well ring-1 ring-ink/[0.06]">
        <p className="m-0 flex items-baseline justify-between gap-2 leading-none">
          <span className="font-display text-lg text-ink">
            Lvl <Ticker value={level} className="text-game-xp" />
          </span>
          <span className="text-xs font-bold text-ink-muted">
            <Ticker value={xpText} />
            <span className="sr-only"> experience</span>
          </span>
        </p>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-game-deep ring-1 ring-ink/10">
          {/* A full-width fill slid in from the left (transform, not width, so it animates off the main thread); the track's rounding clips its left end. */}
          <span
            className="block h-full w-full rounded-full bg-gradient-to-r from-game-xp-deep to-game-xp shadow-[0_0_8px_var(--color-game-xp)] transition-transform duration-300 ease-snap motion-reduce:transition-none"
            style={{ transform: `translateX(${Math.round(xpShare * 100) - 100}%)` }}
          />
        </span>
      </div>
      <PanelButton
        label="Buy XP"
        tone="xp"
        cost={xpCost}
        short={gold !== undefined && gold < xpCost}
        off={atTop}
        offText="Highest level"
        glyph={<ChevronsUpIcon size={24} />}
        onClick={onBuyXp}
      />
      <PanelButton
        label="Reroll"
        tone="reroll"
        cost={rerollCost}
        short={gold !== undefined && gold < rerollCost}
        glyph={<RerollIcon size={22} />}
        onClick={onReroll}
      />
    </div>
  );
}

const TONES = {
  xp: "from-game-xp-deep/90 to-game-deep ring-game-xp/55 hover:ring-game-xp [&_svg]:text-game-xp",
  reroll: "from-game-reroll-deep/90 to-game-deep ring-game-reroll/55 hover:ring-game-reroll [&_svg]:text-game-reroll",
} as const;

function PanelButton({
  label,
  tone,
  cost,
  short,
  off = false,
  offText,
  glyph,
  onClick,
}: {
  label: string;
  tone: keyof typeof TONES;
  cost: number;
  short: boolean;
  off?: boolean;
  offText?: string;
  glyph: ReactNode;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex flex-col items-start leading-tight">
        <span className="text-sm font-extrabold text-ink">{label}</span>
        {off ? <span className="text-xs font-bold text-ink-muted">{offText}</span> : <Price value={cost} short={short} />}
      </span>
      <span aria-hidden="true" className="drop-shadow-[0_1px_0_rgb(0_0_0/0.6)]">
        {glyph}
      </span>
    </>
  );
  const box = `flex min-h-11 flex-1 items-center justify-between rounded-game bg-gradient-to-b px-2.5 py-1 shadow-game-button ring-1 ${TONES[tone]}`;
  if (!onClick) return <span className={box}>{body}</span>;
  // Not enough gold still lets you press it (the round explains why it did not work); the highest level switches it off.
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={off}
      className={`${box} cursor-pointer transition-[box-shadow,filter,translate,scale] duration-150 hover:brightness-115 active:translate-y-px active:shadow-game-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:brightness-100 ${
        short ? "saturate-50" : ""
      }`}
    >
      {body}
    </button>
  );
}

/** The shop odds for the current level: a small cost-coloured pip and a percentage per cost. */
export function OddsStrip({
  percents,
  level,
  spoken = false,
  vertical = false,
}: {
  percents: number[];
  level: number;
  spoken?: boolean;
  /**
   * One pip under the other, each as wide as its column with the percentage at its right (the shop bar's right
   * column), instead of a row. In the game screen picture's one-column layout it is a row of equal pips again.
   */
  vertical?: boolean;
}) {
  return (
    <p className={`m-0 flex gap-1 text-xs font-extrabold tabular ${vertical ? "flex-col items-stretch @max-5xl/screen:flex-row" : "items-center"}`}>
      {spoken && <span className="sr-only">Shop odds at level {level}: </span>}
      {percents.map((percent, i) => (
        <span
          key={i}
          className={`flex items-center gap-1 rounded-full bg-game-deep/70 py-0.5 pr-1.5 pl-1 ring-1 ring-ink/10 ${vertical ? "justify-between @max-5xl/screen:flex-1" : ""} ${COST_TEXT[i + 1]} ${percent === 0 ? "opacity-50" : ""}`}
        >
          <CostShape cost={i + 1} size={8} />
          <span className="sr-only">{i + 1}-cost units </span>
          {percent}%
        </span>
      ))}
    </p>
  );
}

/**
 * The raised gold tab on the panel's top edge and the streak pill beside it
 * (left out when `streak` is not given). A loss streak draws a cool flame.
 */
export function GoldTab({
  gold,
  streak,
  streakKind = "win",
  spoken = false,
  floats = false,
}: {
  gold: number;
  streak?: number;
  streakKind?: "win" | "loss";
  spoken?: boolean;
  /** The practice round: gold spent or gained floats off the tab. */
  floats?: boolean;
}) {
  return (
    <div className="flex items-end gap-2">
      <span className="relative">
      <span
        style={{ clipPath: TAB }}
        className="flex items-center gap-1.5 border-t-2 border-game-trim bg-gradient-to-b from-game-navy-hi to-game-deep px-7 pt-1.5 pb-1 font-display text-xl leading-none text-game-tier-gold shadow-game-panel [text-shadow:0_0_10px_color-mix(in_srgb,var(--color-game-tier-gold)_45%,transparent)]"
      >
        <CoinIcon size={16} />
        <Ticker value={gold} />
        {spoken && <span className="sr-only"> gold</span>}
      </span>
      {floats && <GoldChange gold={gold} />}
      </span>
      {streak !== undefined && (
        <span className="mb-0.5 flex items-center gap-1 rounded-full game-button py-0.5 pr-2.5 pl-1 text-sm font-bold text-ink shadow-game-button ring-1 ring-game-trim/40">
          <FlameIcon size={14} className={streakKind === "loss" ? "text-sky" : "text-retry"} />
          <span className="tabular">{streak}</span>
          <span className="sr-only">{streakKind === "loss" ? (streak === 1 ? " loss in a row" : " losses in a row") : streak === 1 ? " win in a row" : " wins in a row"}</span>
        </span>
      )}
    </div>
  );
}

/**
 * A unit as the shop offers it, drawn like the game's card: the unit's wide
 * art fills it (cropped toward the face; the square portrait when there is
 * no wide art), its traits as small plates with names in the lower left
 * over a dark fade (hidden on cards too small to read them: the unit's card
 * lists them), a subtle sheen, and a name bar in its cost colour with the
 * name at left and the cost at right (under the name when both do not fit). `short` dims it and turns the cost
 * red-pink (not enough gold); `upgrade` adds the game's gold glow (buying it
 * completes a star-up); `deal` staggers its entrance after a reroll. With
 * `onClick` it is a button labelled `label`.
 */
export function ShopCard({
  unit,
  traitIcons,
  onClick,
  label,
  short = false,
  upgrade = false,
  deal,
  fit = false,
}: {
  unit: UnitView;
  traitIcons: Record<string, string | null>;
  onClick?: () => void;
  label?: string;
  short?: boolean;
  upgrade?: boolean;
  /** Position in a freshly dealt row (0 to 4): the card slides in, a little after the one before. */
  deal?: number;
  /**
   * For a phone (the game screen picture in lessons and the cheat sheet): in a card narrower than 6.5rem a one-word
   * name never breaks mid-word; one too long for the card's width is set smaller and a little tighter to fit. Wider
   * cards (and pictures that leave it out) look as before.
   */
  fit?: boolean;
}) {
  const art = unit.splashUrl ?? unit.portraitUrl;
  const squeeze = fit && !unit.name.includes(" ");
  // Dealt after a reroll: each card drops in a little after the one before.
  const dealt = usePlayOnMount<HTMLSpanElement>(FRAMES.deal, { speed: "move", id: "deal", delay: (deal ?? 0) * 55 }, deal !== undefined);
  const body = (
    <span className="@container relative flex h-full flex-col">
      <span className="relative block aspect-[16/10] overflow-hidden">
        {art && (
          <Image
            src={art}
            alt=""
            fill
            sizes="256px"
            quality={90}
            // Where the unit is in its picture (data/sets/art-focus.json), the same fix as every other crop of it.
            style={unit.splashUrl ? focusStyle(artFocus(unit.id, "splash"), { imageAspect: 2, boxAspect: 1.6, fallback: "72% 22%" }) : focusStyle(artFocus(unit.id, "portrait"), { imageAspect: 1, boxAspect: 1.6 })}
            className={`object-cover transition-[filter] duration-200 ${short ? "grayscale-[60%] brightness-75" : ""}`}
          />
        )}
        {/* Fade to dark at the lower left, where the traits sit; a soft sheen across the top. */}
        <span className="absolute inset-0 bg-gradient-to-tr from-game-deep/95 via-game-deep/25 via-45% to-transparent" />
        <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-ink/10 to-transparent" />
        <span className="absolute bottom-1 left-1.5 hidden space-y-0.5 text-left text-xs leading-tight font-bold text-ink [text-shadow:0_1px_2px_rgb(0_0_0/0.9)] @[6.5rem]:block">
          {unit.traits.slice(0, 3).map((trait) => (
            <span key={trait.id} className="flex items-center gap-1">
              <TraitHex tier="inactive" iconUrl={traitIcons[trait.id] ?? trait.iconUrl} size={13} />
              <span className="truncate">{trait.name}</span>
            </span>
          ))}
        </span>
        {upgrade && (
          <span className="absolute top-1 right-1 rounded-full bg-game-deep/85 px-1.5 py-px text-xs font-extrabold text-game-tier-gold ring-1 ring-game-tier-gold/70">
            Star up
          </span>
        )}
      </span>
      <span
        className={`flex flex-1 flex-wrap items-center justify-between gap-x-1 border-t border-ink/20 bg-gradient-to-r to-game-deep px-1 py-1 text-[0.6875rem] leading-tight font-extrabold text-ink @[6.5rem]:px-1.5 @[6.5rem]:text-sm ${COST_DEEP[unit.cost] ?? COST_DEEP[1]}`}
      >
        {/* The name is never cut short: a small card sets it a little smaller, and when it and the cost do not fit on one line, the cost moves under it. A one-word name too long for a phone's narrow card is hyphenated where the browser can. */}
        <span
          className={`min-w-0 break-words hyphens-auto ${squeeze ? "@max-[6.5rem]:text-(length:--name-fit) @max-[6.5rem]:tracking-tight @max-[6.5rem]:break-normal" : ""}`}
          // Sized from the card's width and the name's length (0.6em a letter: the widest measured is 0.58em), never above the
          // card's own size; never broken inside the word, so the cost moves under a name that fills the line.
          style={squeeze ? ({ "--name-fit": `min(0.6875rem, calc((100cqw - 0.5rem) / ${(unit.name.length * 0.6).toFixed(2)}))` } as CSSProperties) : undefined}
        >
          {unit.name}
        </span>
        <span className={`ml-auto flex shrink-0 items-center gap-0.5 text-xs tabular ${short ? "rounded-full bg-game-deep px-1 text-game-short" : ""}`}>
          <CoinIcon size={12} />
          {unit.cost}
        </span>
      </span>
    </span>
  );
  const frame = `relative h-full overflow-hidden rounded-game bg-game-deep ring-2 shadow-game-panel transition-[translate,scale,box-shadow,opacity] duration-150 ${
    COST_RING[unit.cost] ?? COST_RING[1]
  } ${upgrade ? "shadow-[0_0_0_2px_var(--color-game-tier-gold),0_0_14px_2px_color-mix(in_srgb,var(--color-game-tier-gold)_55%,transparent)]" : ""} ${
    short ? "opacity-80" : `hover:-translate-y-1 has-focus-visible:-translate-y-1 active:scale-[0.97] ${upgrade ? "" : (COST_GLOW[unit.cost] ?? COST_GLOW[1])}`
  }`;
  return (
    <HoverCard card={() => <UnitInfo unit={unit} />} className={frame}>
      <span ref={dealt} className="block h-full">
        {onClick ? (
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className="block h-full w-full cursor-pointer text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            {body}
          </button>
        ) : (
          body
        )}
      </span>
    </HoverCard>
  );
}

/** A bought slot: an empty recessed well the size of a card, popping in as the card leaves. */
export function EmptyShopSlot() {
  const ref = usePlayOnMount<HTMLSpanElement>(FRAMES.pop, { speed: "base", id: "slot-pop" });
  return (
    <span ref={ref} className="flex h-full flex-col overflow-hidden rounded-game game-well shadow-game-well ring-1 ring-ink/[0.06]">
      {/* The same boxes as a card (art, then a name bar's height), so the row keeps its height. */}
      <span aria-hidden="true" className="block aspect-[16/10]" />
      <span aria-hidden="true" className="block py-1 text-sm leading-tight">&nbsp;</span>
      <span className="sr-only">Empty shop slot</span>
    </span>
  );
}

/**
 * The game's sell zone: while a unit is picked up, the shop turns into one
 * wide target ("Sell Ahri for 4"), also while a unit is dragged (`aimed`
 * when the drag is over it, and dropping there sells). It
 * covers the cards (place it in the row's relative box), so the row keeps
 * its height.
 */
export function SellZone({ name, value, onSell, aimed = false }: { name: string; value: number; onSell: () => void; aimed?: boolean }) {
  const ref = usePlayOnMount<HTMLButtonElement>(FRAMES.pop, { speed: "quick", id: "sell-zone" });
  return (
    <button
      ref={ref}
      type="button"
      onClick={onSell}
      className={`absolute inset-0 z-10 flex w-full cursor-pointer items-center justify-center gap-3 rounded-game border-2 border-dashed border-game-sell text-lg font-extrabold text-ink shadow-game-well transition-colors duration-150 hover:bg-game-sell/30 ${aimed ? "bg-game-sell/30" : "bg-game-sell-tint"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`}
    >
      <span>Sell {name} for</span>
      <span className="flex items-center gap-1.5 text-accent tabular">
        <CoinIcon size={20} />
        {value}
      </span>
    </button>
  );
}
