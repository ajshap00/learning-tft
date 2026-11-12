import Image from "next/image";
import type { ReactNode } from "react";
import { StarIcon } from "@/components/lesson/icons";
import { HoverCard } from "./HoverCard";

/** A six-sided space, point up, like the spaces on the game's board. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";

/** The game outlines a unit by what it costs: 1 grey, 2 green, 3 blue, 4 purple, 5 gold. */
export const COST_FILL: Record<number, string> = {
  1: "bg-cost-1",
  2: "bg-correct",
  3: "bg-sky",
  4: "bg-cost-4",
  5: "bg-accent",
};

export type HexUnit = {
  name: string;
  cost: number;
  /** Square portrait, face centred. Preferred. */
  iconUrl?: string | null;
  /** Wide picture, used when there is no portrait. */
  imageUrl: string | null;
  stars?: number;
  items?: { name: string; imageUrl: string | null }[];
};

export type HexPiece = {
  row: number;
  col: number;
  unit: HexUnit;
  held?: boolean;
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
 * stars above and items below. Pointing at a unit shows its card. With
 * `onHex` every space is a button (the positioning lesson moves units with
 * it); without, it is a still picture described by `label`.
 */
export function HexBoard({
  pieces,
  onHex,
  hexLabel,
  label,
  className = "",
}: {
  pieces: HexPiece[];
  onHex?: (row: number, col: number) => void;
  /** Spoken name of a space when it is a button. */
  hexLabel?: (row: number, col: number, piece: HexPiece | undefined) => string;
  /** Description of the still picture. */
  label?: string;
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
          <Hex piece={piece} />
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
      cells.push(
        <div key={`${row}-${col}`} style={style} className={`absolute ${piece?.held ? "z-10 -translate-y-[8%]" : ""}`}>
          {piece?.card && !piece.held ? (
            <HoverCard card={piece.card} className="absolute inset-0">
              {inner}
            </HoverCard>
          ) : (
            inner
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

/** A unit's portrait: the square one when the set has it, else the wide picture cropped toward the face. */
export function UnitPortrait({ unit, sizes }: { unit: { iconUrl?: string | null; imageUrl: string | null }; sizes: string }) {
  if (unit.iconUrl) {
    return <Image src={unit.iconUrl} alt="" fill sizes={sizes} quality={90} className="object-cover" />;
  }
  if (unit.imageUrl) {
    return <Image src={unit.imageUrl} alt="" fill sizes={sizes} quality={90} className="object-cover object-[76%_30%]" />;
  }
  return null;
}

function Hex({ piece }: { piece: HexPiece | undefined }) {
  if (!piece) {
    return <span aria-hidden="true" style={{ clipPath: HEX }} className="absolute inset-[5%] bg-ink/[0.07]" />;
  }
  const { unit, held } = piece;
  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span
        style={{ clipPath: HEX }}
        className={`absolute inset-[2%] ${held ? "bg-ink" : (COST_FILL[unit.cost] ?? "bg-cost-1")}`}
      />
      <span style={{ clipPath: HEX }} className="absolute inset-[8%] bg-sunken">
        <UnitPortrait unit={unit} sizes="(min-width: 640px) 128px, 96px" />
      </span>
      {(unit.stars ?? 1) > 1 && (
        <span className="absolute inset-x-0 -top-[4%] flex justify-center text-accent">
          {Array.from({ length: unit.stars ?? 1 }, (_, i) => (
            <StarIcon key={i} size={11} className="stroke-paper" />
          ))}
        </span>
      )}
      {unit.items && unit.items.length > 0 && (
        <span className="absolute inset-x-0 -bottom-[2%] flex justify-center gap-px">
          {unit.items.map((item, i) =>
            item.imageUrl ? (
              <Image
                key={i}
                src={item.imageUrl}
                alt=""
                width={40}
                height={40}
                quality={90}
                className="w-[26%] max-w-5 rounded-[3px] ring-1 ring-paper"
              />
            ) : null,
          )}
        </span>
      )}
    </span>
  );
}
