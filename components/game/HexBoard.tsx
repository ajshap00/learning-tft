import type { ReactNode } from "react";
import { StarIcon } from "@/components/lesson/icons";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ItemIcon } from "./ItemIcon";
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
  /** Greyed out: a unit that fell in the fight (a lesson picture after a lost fight). */
  fallen?: boolean;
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
 * it); without, it is a still picture described by `label`. Spaces are lit
 * a little more toward your side (the back row), and each unit casts a
 * small shadow on its space.
 */
export function HexBoard({
  pieces,
  onHex,
  hexLabel,
  label,
  inviting = false,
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
          <Hex piece={piece} inviting={inviting} row={row} />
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
        <div key={`${row}-${col}`} style={style} className={`absolute ${piece?.held ? "z-10 -translate-y-[8%]" : ""} ${piece?.fallen ? "opacity-40 grayscale" : ""}`}>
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
                <ItemIcon key={`${item.id}-${i}`} item={item} size={18} className="rounded-game-sm shadow-game-lift ring-1 ring-game-deep" />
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

/** Empty-space light per row, front (0) to back (3): nearer your side reads a touch brighter. */
const ROW_LIGHT = ["bg-ink/[0.05]", "bg-ink/[0.06]", "bg-ink/[0.075]", "bg-ink/[0.09]"];

function Hex({ piece, inviting, row }: { piece: HexPiece | undefined; inviting: boolean; row: number }) {
  if (!piece) {
    return (
      <span aria-hidden="true" className="absolute inset-[5%]">
        {/* A lighter rim, then the face with a faint glow in its middle. */}
        <span style={{ clipPath: HEX }} className={`absolute inset-0 transition-colors duration-150 ${inviting ? "bg-ink/30" : "bg-ink/[0.12]"}`} />
        <span
          style={{ clipPath: HEX }}
          className={`absolute inset-[3%] bg-radial from-ink/[0.07] to-transparent to-75% transition-colors duration-150 ${
            inviting ? "bg-ink/[0.16]" : (ROW_LIGHT[row] ?? ROW_LIGHT[0])
          }`}
        />
      </span>
    );
  }
  const { unit, held, marked } = piece;
  // 0 hides the star marker (boards that only point out 3-star units).
  const stars = Math.max(0, unit.stars ?? 1);
  return (
    <span aria-hidden="true" className="absolute inset-0">
      {/* The unit's shadow on its space. */}
      <span className="absolute inset-x-[14%] -bottom-[3%] h-[16%] rounded-full bg-radial from-game-deep/80 to-transparent to-70%" />
      {marked && <span style={{ clipPath: HEX }} className="animate-pop absolute -inset-[4%] bg-accent" />}
      <span
        style={{ clipPath: HEX }}
        className={`absolute inset-[2%] ${held ? "bg-ink" : (COST_FILL[unit.cost] ?? "bg-cost-1")}`}
      />
      {/* A thin dark line between the cost ring and the face keeps the ring crisp. */}
      <span style={{ clipPath: HEX }} className="absolute inset-[6.5%] bg-game-deep" />
      <span style={{ clipPath: HEX }} className="absolute inset-[8.5%]">
        <UnitPortrait unit={unit} sizes="(min-width: 640px) 128px, 96px" className="absolute inset-0" />
        <span className="absolute inset-0 bg-gradient-to-b from-ink/10 via-transparent to-game-deep/35" />
      </span>
      {stars > 0 && (
        <span className="absolute inset-x-0 -top-[7%] flex justify-center">
          <span className="flex items-center rounded-full bg-game-deep/85 px-1 py-px text-accent shadow-game-lift">
            {Array.from({ length: stars }, (_, i) => (
              <StarIcon key={i} size={10} className="stroke-game-deep" />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}
