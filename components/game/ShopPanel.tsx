import Image from "next/image";
import type { ReactNode } from "react";
import { CoinIcon } from "@/components/lesson/icons";
import type { UnitView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ChevronsUpIcon, CostShape, FlameIcon, RerollIcon } from "./icons";
import { UnitInfo } from "./InfoCards";
import { COST_RING } from "./UnitPortrait";

/**
 * The parts of the shop panel at the bottom of the game screen: the level
 * box with Buy XP and Reroll, the shop odds strip, the gold tab with the
 * streak, and the shop cards. GameScreen lays them out on the navy panel and
 * makes each one a pickable part.
 */

/** Text colour per cost for the odds strip (1 grey, 2 green, 3 blue, 4 purple, 5 gold). */
const COST_TEXT: Record<number, string> = {
  1: "text-cost-1",
  2: "text-correct",
  3: "text-sky",
  4: "text-cost-4",
  5: "text-accent",
};

/** Deep cost shades behind the name on a shop card. */
const COST_DEEP: Record<number, string> = {
  1: "bg-cost-1-deep",
  2: "bg-cost-2-deep",
  3: "bg-cost-3-deep",
  4: "bg-cost-4-deep",
  5: "bg-cost-5-deep",
};

/** Raised tab shape: slanted sides, wider at the bottom. */
const TAB = "polygon(0.6rem 0, calc(100% - 0.6rem) 0, 100% 100%, 0 100%)";

function Price({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-1 text-xs font-bold text-accent tabular">
      <CoinIcon size={12} />
      {value}
      <span className="sr-only"> gold</span>
    </span>
  );
}

/** "Lvl. 6" with the XP as "12/20" and the XP line, then Buy XP and Reroll. */
export function LevelBox({
  level,
  xpText,
  xpShare,
  xpCost,
  rerollCost,
  onBuyXp,
  onReroll,
}: {
  level: number;
  /** "12/20", or "max" at the top level. */
  xpText: string;
  xpShare: number;
  xpCost: number;
  rerollCost: number;
  onBuyXp?: () => void;
  onReroll?: () => void;
}) {
  return (
    <div className="flex h-full flex-col gap-1.5">
      <div>
        <p className="flex items-baseline justify-between text-base font-bold text-ink tabular">
          Lvl. {level}
          <span className="text-xs font-bold text-ink-muted tabular">
            {xpText}
            <span className="sr-only"> experience</span>
          </span>
        </p>
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full game-well shadow-game-well">
          <span className="block h-full rounded-full bg-gradient-to-b from-sky to-cost-3-deep transition-[width] duration-300" style={{ width: `${Math.round(xpShare * 100)}%` }} />
        </span>
      </div>
      <PanelButton label="Buy XP" cost={xpCost} glyph={<ChevronsUpIcon size={26} className="text-sky" />} onClick={onBuyXp} />
      <PanelButton label="Reroll" cost={rerollCost} glyph={<RerollIcon size={24} className="text-game-trim" />} onClick={onReroll} />
    </div>
  );
}

function PanelButton({ label, cost, glyph, onClick }: { label: string; cost: number; glyph: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex flex-col items-start leading-tight">
        <span className="text-sm font-bold text-ink">{label}</span>
        <Price value={cost} />
      </span>
      {glyph}
    </>
  );
  const box = "flex min-h-12 flex-1 items-center justify-between rounded-game game-button px-2.5 py-1 shadow-game-button ring-1 ring-game-trim/45";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${box} cursor-pointer transition-[box-shadow,filter,transform] duration-150 hover:ring-game-trim hover:brightness-125 active:translate-y-px active:shadow-game-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {body}
    </button>
  ) : (
    <span className={box}>{body}</span>
  );
}

/** The shop odds for the current level: a coloured shape and a percentage per cost. */
export function OddsStrip({ percents, level, spoken = false }: { percents: number[]; level: number; spoken?: boolean }) {
  return (
    <p className="flex items-center gap-2.5 text-xs font-bold tabular">
      {spoken && <span className="sr-only">Shop odds at level {level}: </span>}
      {percents.map((percent, i) => (
        <span key={i} className={`flex items-center gap-1 ${COST_TEXT[i + 1]} ${percent === 0 ? "opacity-60" : ""}`}>
          <CostShape cost={i + 1} size={9} />
          <span className="sr-only">{i + 1}-cost units </span>
          {percent}%
        </span>
      ))}
    </p>
  );
}

/**
 * The raised gold tab at the top of the panel and the streak pill beside it
 * (left out when `streak` is not given). A loss streak draws a cool flame.
 */
export function GoldTab({
  gold,
  streak,
  streakKind = "win",
  spoken = false,
}: {
  gold: number;
  streak?: number;
  streakKind?: "win" | "loss";
  spoken?: boolean;
}) {
  return (
    <div className="flex items-end gap-2">
      <span
        style={{ clipPath: TAB }}
        className="flex items-center gap-1.5 border-t-2 border-game-trim/70 game-panel px-6 pt-1.5 pb-1 font-display text-lg leading-none text-ink"
      >
        <CoinIcon size={15} />
        <span className="tabular">{gold}</span>
        {spoken && <span className="sr-only"> gold</span>}
      </span>
      {streak !== undefined && (
        <span className="mb-0.5 flex items-center gap-1 rounded-full game-button py-0.5 pr-2.5 pl-1 text-sm font-bold text-ink shadow-game-button ring-1 ring-game-trim/40">
          <FlameIcon size={14} className={streakKind === "loss" ? "text-sky" : "text-retry"} />
          <span className="tabular">{streak}</span>
          <span className="sr-only">{streakKind === "loss" ? " losses in a row" : " wins in a row"}</span>
        </span>
      )}
    </div>
  );
}

/**
 * A unit as the shop offers it: its wide art filling the card, its traits
 * down the left (glyph and name), a name bar along the bottom in a deep
 * shade of its cost colour with the cost at the right, and a thin frame in
 * the cost colour. With `onClick` it is a button (the practice round).
 */
export function ShopCard({
  unit,
  traitIcons,
  onClick,
  label,
}: {
  unit: UnitView;
  traitIcons: Record<string, string | null>;
  onClick?: () => void;
  label?: string;
}) {
  const body = (
    <>
      <span className="relative block aspect-[16/10]">
        {unit.splashUrl && (
          <Image src={unit.splashUrl} alt="" fill sizes="256px" quality={90} className="object-cover object-[70%_20%]" />
        )}
        <span className="absolute inset-0 bg-gradient-to-r from-game-deep/90 via-game-deep/30 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-game-deep/80 to-transparent" />
        <span className="absolute top-1.5 left-1.5 space-y-0.5 text-left text-xs leading-tight font-bold text-ink [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
          {unit.traits.slice(0, 3).map((trait) => (
            <span key={trait.id} className="flex items-center gap-1">
              {traitIcons[trait.id] ? (
                <Image src={traitIcons[trait.id]!} alt="" width={12} height={12} className="opacity-90" />
              ) : null}
              <span className="truncate">{trait.name}</span>
            </span>
          ))}
        </span>
      </span>
      <span
        className={`flex items-center justify-between gap-1 border-t border-ink/15 px-1.5 py-1 text-sm leading-tight font-bold text-ink ${COST_DEEP[unit.cost] ?? COST_DEEP[1]}`}
      >
        <span className="truncate">{unit.name}</span>
        <span className="flex shrink-0 items-center gap-0.5 text-xs tabular">
          <CoinIcon size={12} />
          {unit.cost}
        </span>
      </span>
    </>
  );
  return (
    <HoverCard
      card={<UnitInfo unit={unit} />}
      className={`relative overflow-hidden rounded-game bg-game-deep shadow-game-panel ring-2 transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-game-lift has-focus-visible:-translate-y-0.5 ${COST_RING[unit.cost] ?? COST_RING[1]}`}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          className="block w-full cursor-pointer text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        >
          {body}
        </button>
      ) : (
        body
      )}
    </HoverCard>
  );
}
