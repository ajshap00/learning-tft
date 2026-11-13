"use client";

import Image from "next/image";
import type { HTMLAttributes, ReactNode } from "react";
import { dropId } from "@/lib/game/drag";
import type { ItemView } from "@/lib/sets/catalog";
import { HoverCard } from "./HoverCard";
import { ItemInfo, UnitInfo } from "./InfoCards";
import { ItemFrame } from "./ItemIcon";
import { StarMark } from "./StarMark";
import { COST_FILL, isUnitView, UnitPortrait, type PortraitUnit } from "./UnitPortrait";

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
  /** Dimmed: the unit is being dragged somewhere else. */
  dimmed?: boolean;
  /** Shown beside the unit while the pointer is over it. Without it, a full catalogue unit gets its own card (with its items). */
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

/*
 * Marks on a unit are sized from the space's width (1em = one space across,
 * via a container query on the board), so every board, from a phone lesson
 * picture to the desktop game screen, draws them in the same proportion and
 * nothing of one unit reaches a neighbour's space:
 * - items: up to three squares a quarter of the space wide, centred, their
 *   lower edge 21% above the space's bottom point, where the hex is still
 *   wider than the three of them;
 * - stars: one tight mark (2 stars silver, 3 gold) on the top edge, inside
 *   the space's narrow top.
 */
const SPACE_EM = { fontSize: `calc(100cqw / ${COLS + 0.5})` };
const ITEM_EM = 0.24;
const ITEM_GAP_EM = 0.025;
const STAR_EM = 0.16;

/**
 * Your half of the game board as it looks in a game: four rows of six-sided
 * spaces, units shown by their real portraits with a cost-coloured outline,
 * a star mark on 2- and 3-star units and held items tucked along the foot
 * of the unit's own space, as the game draws them. Pointing at a unit (or
 * focusing it with the keyboard on a still picture) shows its card, which
 * lists its items; pointing at one of the item squares shows that item's
 * card, and moving back onto the unit hands the card back. With
 * `onHex` every space is a button (the positioning lesson moves units with
 * it; each space then carries a `data-drop` id for `useDrag`, `pieceProps`
 * makes units draggable and `target` lights the space a drag would land
 * on); without, it is a still picture described by `label`. Spaces are lit
 * a little more toward your side (the back row), and each unit casts a
 * small shadow on its space.
 */
export function HexBoard({
  pieces,
  onHex,
  hexLabel,
  label,
  inviting = false,
  lit = false,
  pieceProps,
  target,
  glow,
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
  /** Empty spaces drawn a little brighter (the game screen picture, where the board is the stage). */
  lit?: boolean;
  /** With `onHex`: extra props for a space's button (drag handlers on a unit that can be dragged). */
  pieceProps?: (row: number, col: number, piece: HexPiece | undefined) => HTMLAttributes<HTMLButtonElement> | undefined;
  /** The space a drag would land on: it lights up like an inviting space. */
  target?: { row: number; col: number } | null;
  /** Spaces tinted in the accent colour (a lesson figure lighting the front rows, say); a unit there keeps its look. */
  glow?: { row: number; col: number }[];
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
      const aimed = target?.row === row && target.col === col;
      const glowing = glow?.some((g) => g.row === row && g.col === col) ?? false;
      const inner = (
        <>
          <Hex piece={piece} inviting={inviting || aimed} lit={lit} row={row} glowing={glowing} />
          {aimed && piece && <span aria-hidden="true" style={{ clipPath: HEX }} className="pointer-events-none absolute inset-[5%] z-10 bg-ink/30" />}
          {onHex && (
            <button
              {...pieceProps?.(row, col, piece)}
              type="button"
              onClick={() => onHex(row, col)}
              aria-label={hexLabel?.(row, col, piece)}
              aria-pressed={piece ? Boolean(piece.held) : undefined}
              className="absolute inset-[6%] cursor-pointer rounded-full bg-transparent"
            />
          )}
        </>
      );
      const card = piece && !piece.held ? cardFor(piece) : null;
      cells.push(
        <div
          key={`${row}-${col}`}
          style={style}
          data-drop={onHex ? dropId({ at: "board", row, col }) : undefined}
          className={`absolute transition-[translate,opacity] duration-150 ${piece?.held ? "z-10 -translate-y-[8%]" : ""} ${piece?.fallen ? "opacity-40 grayscale" : ""} ${piece?.dimmed ? "opacity-40" : ""}`}
        >
          {piece && card ? (
            <HoverCard
              card={card}
              shy={!piece.card}
              focusable={!onHex}
              label={describe(piece)}
              className="absolute inset-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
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
      role={onHex || pieces.some((p) => cardFor(p)) ? "group" : "img"}
      aria-label={label}
      className={`relative w-full ${className}`}
      style={{ aspectRatio: `${COLS + 0.5} / ${TALL * ROWS_TALL}`, containerType: "inline-size" }}
    >
      {cells}
    </div>
  );
}

/** The piece's card: the one given, else a full catalogue unit's own card with its items, else none. */
function cardFor(piece: HexPiece): ReactNode | (() => ReactNode) | null {
  if (piece.card) return piece.card;
  const unit = piece.unit;
  return isUnitView(unit) ? () => <UnitInfo unit={unit} items={piece.unit.items} /> : null;
}

/** "Krug, 3-star, holding Warmog's Armor and Spirit Visage": a unit on the board in words. */
function describe(piece: HexPiece): string {
  const { name, stars, items = [] } = piece.unit;
  return `${name}${stars && stars >= 2 ? `, ${stars}-star` : ""}${items.length > 0 ? `, holding ${items.map((i) => i.name).join(" and ")}` : ""}`;
}

/** Empty-space light per row, front (0) to back (3): nearer your side reads a touch brighter. */
const ROW_LIGHT = ["bg-ink/[0.05]", "bg-ink/[0.06]", "bg-ink/[0.075]", "bg-ink/[0.09]"];
/** The same, a step brighter, for a `lit` board. */
const ROW_LIGHT_LIT = ["bg-ink/[0.08]", "bg-ink/[0.095]", "bg-ink/[0.11]", "bg-ink/[0.13]"];

function Hex({ piece, inviting, lit, row, glowing = false }: { piece: HexPiece | undefined; inviting: boolean; lit: boolean; row: number; glowing?: boolean }) {
  if (!piece && glowing) {
    return (
      <span aria-hidden="true" className="absolute inset-[5%]">
        <span style={{ clipPath: HEX }} className="absolute inset-0 bg-accent/45" />
        <span style={{ clipPath: HEX }} className="absolute inset-[6%] bg-radial from-accent/10 to-accent/25" />
      </span>
    );
  }
  if (!piece) {
    const rows = lit ? ROW_LIGHT_LIT : ROW_LIGHT;
    return (
      <span aria-hidden="true" className="absolute inset-[5%]">
        {/* A lighter rim, then the face with a faint glow in its middle. */}
        <span
          style={{ clipPath: HEX }}
          className={`absolute inset-0 transition-colors duration-150 ${inviting ? "bg-ink/30" : lit ? "bg-ink/[0.18]" : "bg-ink/[0.12]"}`}
        />
        <span
          style={{ clipPath: HEX }}
          className={`absolute inset-[3%] bg-radial to-transparent to-75% transition-colors duration-150 ${lit ? "from-ink/[0.1]" : "from-ink/[0.07]"} ${
            inviting ? "bg-ink/[0.16]" : (rows[row] ?? rows[0])
          }`}
        />
      </span>
    );
  }
  const { unit, held, marked } = piece;
  // Stars below 2 draw no mark (callers pass 0 to hide a 2-star too, as boards that only point out 3-stars do).
  const stars = Math.max(0, unit.stars ?? 1);
  const items = unit.items ?? [];
  return (
    <span aria-hidden="true" className="absolute inset-0">
      {/* The unit's shadow on its space. */}
      <span className="absolute inset-x-[14%] -bottom-[3%] h-[16%] rounded-full bg-radial from-game-deep/80 to-transparent to-70%" />
      {marked && <span style={{ clipPath: HEX }} className="animate-pop absolute -inset-[4%] bg-accent" />}
      {glowing && !marked && <span style={{ clipPath: HEX }} className="absolute -inset-[4%] bg-accent/45" />}
      {/* A 3-star unit wears a gold rim with a soft glow outside its cost ring, so it stands out at a glance. */}
      {stars >= 3 && !marked && (
        <span className="absolute -inset-[3.5%] [filter:drop-shadow(0_0_0.3rem_color-mix(in_srgb,var(--color-game-tier-gold)_60%,transparent))]">
          <span
            style={{ clipPath: HEX }}
            className="absolute inset-0 bg-gradient-to-b from-game-tier-gold to-game-tier-gold-deep"
          />
        </span>
      )}
      <span
        style={{ clipPath: HEX }}
        className={`absolute inset-[2%] ${held ? "bg-ink" : (COST_FILL[unit.cost] ?? "bg-cost-1")}`}
      />
      {/* A thin dark line between the cost ring and the face keeps the ring crisp. */}
      <span style={{ clipPath: HEX }} className="absolute inset-[6.5%] bg-game-deep" />
      <span style={{ clipPath: HEX }} className="absolute inset-[8.5%]">
        <UnitPortrait unit={unit} card={false} sizes="(min-width: 1024px) 80px, (min-width: 640px) 64px, 40px" className="absolute inset-0" />
        <span className="absolute inset-0 bg-gradient-to-b from-ink/10 via-transparent to-game-deep/35" />
      </span>
      {(stars >= 2 || items.length > 0) && (
        <span style={SPACE_EM} className="absolute inset-0">
          {stars >= 2 && (
            <span className="absolute inset-x-0 top-[5%] flex justify-center" style={{ fontSize: `${STAR_EM}em` }}>
              <StarMark stars={stars} />
            </span>
          )}
          {items.length > 0 && (
            <span className="absolute inset-x-0 bottom-[21%] flex justify-center" style={{ gap: `${ITEM_GAP_EM}em` }}>
              {items.slice(0, 3).map((item, i) => (
                <ItemSquare key={`${item.id}-${i}`} item={item} />
              ))}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/**
 * A held item on the board: a small square with a thin dark outline, sized in
 * em (see SPACE_EM). Pointing at it (or tapping it) opens the item's card;
 * its hit area reaches a little past the square, within the unit's space.
 */
function ItemSquare({ item }: { item: ItemView }) {
  const box = { width: `${ITEM_EM}em`, height: `${ITEM_EM}em` };
  return (
    <HoverCard
      as="span"
      card={() => <ItemInfo item={item} />}
      className="relative block before:absolute before:-inset-[0.02em] before:content-['']"
    >
      <ItemPicture item={item} box={box} />
    </HoverCard>
  );
}

function ItemPicture({ item, box }: { item: ItemView; box: { width: string; height: string } }) {
  return (
    <span style={box} className="relative block rounded-[0.03em]">
      {item.imageUrl ? (
        <Image
          src={item.imageUrl}
          alt=""
          width={48}
          height={48}
          quality={90}
          style={box}
          className="block rounded-[0.03em] shadow-game-lift ring-1 ring-game-deep"
        />
      ) : (
        <span style={box} className="block rounded-[0.03em] bg-sunken ring-1 ring-game-deep" />
      )}
      {/* Board items are about 16px on screen: a 1px frame. */}
      <ItemFrame category={item.category} unframed={item.unframedIcon} size={16} />
    </span>
  );
}
