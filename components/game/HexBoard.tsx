import type { ReactNode } from "react";
import { StarIcon } from "@/components/lesson/icons";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ItemIcon } from "./ItemIcon";
import { UnitBars } from "./UnitBars";
import { COST_FILL, UnitPortrait, type PortraitUnit } from "./UnitPortrait";

export { COST_FILL, UnitPortrait };

/** A six-sided space, point up, like the spaces on the game's board. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";

/** A unit on the board: the catalogue's picture fields plus stars and held items. */
export type HexUnit = PortraitUnit & {
  name: string;
  stars?: number;
  items?: ItemView[];
};

export type HexPiece = {
  row: number;
  col: number;
  unit: HexUnit;
  held?: boolean;
  /** Outlined in the accent colour (a lesson picture marking new units). */
  marked?: boolean;
  /** Shown beside the unit while the pointer is over it. */
  card?: ReactNode;
};

const COLS = 7;
const ROWS = 4;
/** A point-up hex is 1.1547 times as tall as it is wide; each row starts three quarters of a hex below the last. */
const TALL = 1.1547;
const ROWS_TALL = 1 + (ROWS - 1) * 0.75;
const W = 100 / (COLS + 0.5);
const H = 100 / ROWS_TALL;
const ROW_STEP = H * 0.75;

/**
 * Your half of the game board as it looks in a game: four rows of six-sided
 * spaces, units shown by their real portraits with a cost-coloured outline,
 * stars above and items below. Pointing at a unit shows its card; pointing
 * at one of its items shows the item's card. With
 * `onHex` every space is a button (the positioning lesson moves units with
 * it); without, it is a still picture described by `label`. `bars` draws
 * the game's health and mana bar over each unit (stars at its left end)
 * instead of the row of stars, as the game-screen picture does.
 */
export function HexBoard({
  pieces,
  onHex,
  hexLabel,
  label,
  inviting = false,
  bars = false,
  className = "",
}: {
  pieces: HexPiece[];
  onHex?: (row: number, col: number) => void;
  /** Spoken name of a space when it is a button. */
  hexLabel?: (row: number, col: number, piece: HexPiece | undefined) => string;
  /** Description of the still picture, or the name of the group of spaces. */
  label?: string;
  /** Something is picked up: empty spaces light up as places to put it. */
  inviting?: boolean;
  /** Health and mana bars over the units, with star pips. */
  bars?: boolean;
  className?: string;
}) {
  const cells = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const piece = pieces.find((p) => p.row === row && p.col === col);
      const style = {
        left: `${(col + (row % 2 === 1 ? 0.5 : 0)) * W}%`,
        top: `${row * ROW_STEP}%`,
        width: `${W}%`,
        height: `${H}%`,
      };
      const inner = (
        <>
          <Hex piece={piece} inviting={inviting} bars={bars} mana={((row * 3 + col * 5) % 7) / 14} />
          {onHex && (
            <button
              type="button"
              onClick={() => onHex(row, col)}
              aria-label={hexLabel?.(row, col, piece)}
              aria-pressed={piece ? Boolean(piece.held) : undefined}
              className="absolute inset-[6%] cursor-pointer rounded-full bg-transparent"
            />
          )}
        </>
      );
      const items = piece?.unit.items ?? [];
      cells.push(
        <div key={`${row}-${col}`} style={style} className={`absolute ${piece?.held ? "z-10 -translate-y-[8%]" : ""}`}>
          {piece?.card && !piece.held ? (
            <HoverCard card={piece.card} className="absolute inset-0">
              {inner}
            </HoverCard>
          ) : (
            inner
          )}
          {/* Items sit outside the unit's card area so each shows its own card. */}
          {items.length > 0 && (
            <span
              className="absolute inset-x-0 -bottom-[2%] z-10 flex justify-center gap-px"
              onClick={onHex ? () => onHex(row, col) : undefined}
            >
              {items.map((item, i) => (
                <ItemIcon key={`${item.id}-${i}`} item={item} size={18} className="rounded-[3px] ring-1 ring-paper" />
              ))}
            </span>
          )}
        </div>,
      );
    }
  }
  return (
    <div
      role={onHex ? "group" : "img"}
      aria-label={label}
      className={`relative w-full ${className}`}
      style={{ aspectRatio: `${COLS + 0.5} / ${TALL * ROWS_TALL}` }}
    >
      {cells}
    </div>
  );
}

function Hex({ piece, inviting, bars, mana }: { piece: HexPiece | undefined; inviting: boolean; bars: boolean; mana: number }) {
  if (!piece) {
    return (
      <span
        aria-hidden="true"
        style={{ clipPath: HEX }}
        className={`absolute inset-[5%] transition-colors duration-150 ${inviting ? "bg-ink/[0.18]" : "bg-ink/[0.07]"}`}
      />
    );
  }
  const { unit, held, marked } = piece;
  return (
    <span aria-hidden="true" className="absolute inset-0">
      {marked && <span style={{ clipPath: HEX }} className="animate-pop absolute -inset-[4%] bg-accent" />}
      <span
        style={{ clipPath: HEX }}
        className={`absolute inset-[2%] ${held ? "bg-ink" : (COST_FILL[unit.cost] ?? "bg-cost-1")}`}
      />
      <span style={{ clipPath: HEX }} className="absolute inset-[8%]">
        <UnitPortrait unit={unit} sizes="(min-width: 640px) 128px, 96px" className="absolute inset-0" />
      </span>
      {bars ? (
        <span className="absolute inset-x-[14%] -top-[9%] z-10 flex">
          <UnitBars stars={unit.stars ?? 1} mana={mana} />
        </span>
      ) : (unit.stars ?? 1) > 1 && (
        <span className="absolute inset-x-0 -top-[4%] flex justify-center text-accent">
          {Array.from({ length: unit.stars ?? 1 }, (_, i) => (
            <StarIcon key={i} size={11} className="stroke-paper" />
          ))}
        </span>
      )}
    </span>
  );
}
