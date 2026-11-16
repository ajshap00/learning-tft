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
  /** A stable id (the practice round's unit id): the unit's picture carries it as `data-piece`, so a move can slide it from where it was. */
  id?: number | string;
  /** The other spaces it stands on (a unit that takes two team spaces): drawn joined to its own space. */
  also?: { row: number; col: number }[];
  /** Not on the board yet (a guided build's later step): faded out, with the empty space showing; on a `fade` board it fades in and out. */
  hidden?: boolean;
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
  cardFocus = true,
  fade = false,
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
  /** On a still picture, units take keyboard focus to show their card; false inside a picture that is hidden from screen readers (the game screen). */
  cardFocus?: boolean;
  /** Units fade and grow in and out as they are shown and hidden (`hidden`), over their empty spaces (a guided build). */
  fade?: boolean;
  className?: string;
}) {
  const cells = [];
  /** A unit's look on a `fade` board: shown, or faded out over its empty space. */
  const fadeLook = (piece: HexPiece) =>
    `absolute inset-0 transition-[opacity,scale] duration-300 ease-snap ${piece.hidden ? "scale-75 opacity-0" : ""}`;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const piece = pieces.find((p) => p.row === row && p.col === col);
      // The second space of a unit that takes two: its picture again, dimmed, joined to the first by a band (drawn below).
      const spanned = piece ? undefined : pieces.find((p) => p.also?.some((h) => h.row === row && h.col === col));
      const style = {
        left: `${(col + (row % 2 === 1 ? 0.5 : 0)) * W}%`,
        top: `${row * ROW_STEP}%`,
        width: `${W}%`,
        height: `${H}%`,
      };
      const aimed = target?.row === row && target.col === col;
      const glowing = glow?.some((g) => g.row === row && g.col === col) ?? false;
      const unitHex = <Hex piece={piece} inviting={inviting || aimed} aimed={aimed} lit={lit} row={row} glowing={glowing} interactive={Boolean(onHex)} />;
      const inner = (
        <>
          {spanned ? (
            <>
              <Hex piece={undefined} inviting={false} lit={lit} row={row} />
              <span aria-hidden="true" className={fade ? fadeLook(spanned) : "absolute inset-0"}>
                <SecondSpace piece={spanned} />
              </span>
            </>
          ) : piece && fade ? (
            <>
              <Hex piece={undefined} inviting={false} lit={lit} row={row} />
              <span aria-hidden="true" className={fadeLook(piece)}>
                {unitHex}
              </span>
            </>
          ) : (
            unitHex
          )}
          {aimed && piece && <span aria-hidden="true" style={{ clipPath: HEX }} className="pointer-events-none absolute inset-[5%] z-10 bg-ink/30" />}
          {onHex && (
            <button
              {...pieceProps?.(row, col, piece)}
              type="button"
              onClick={() => onHex(row, col)}
              aria-label={hexLabel?.(row, col, piece)}
              aria-pressed={piece ? Boolean(piece.held) : undefined}
              // The hit area (::after) grows to the whole hex, clipped to its shape: hexes tile, so neighbours never overlap.
              // The space's own box (which overlaps the next row's) takes no pointer, only this button does.
              className="pointer-events-auto absolute inset-[6%] cursor-pointer rounded-full bg-transparent after:absolute after:-inset-[6.82%] after:[clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"
            />
          )}
        </>
      );
      // A held unit shows no card, but keeps its wrapper, so its button stays put and keeps keyboard focus.
      const card = piece ? cardFor(piece) : null;
      cells.push(
        <div
          key={`${row}-${col}`}
          style={style}
          data-drop={onHex ? dropId({ at: "board", row, col }) : undefined}
          className={`absolute transition-[translate,opacity] duration-150 ${onHex ? "group/hex pointer-events-none" : ""} ${piece?.held ? "z-10 -translate-y-[8%]" : ""} ${piece?.fallen ? "opacity-40 grayscale" : ""} ${piece?.dimmed ? "opacity-40" : ""}`}
        >
          {piece && card ? (
            <HoverCard
              card={card}
              hover={!piece.held && !piece.hidden}
              shy={!piece.card}
              focusable={!onHex && cardFocus}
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
      {pieces.flatMap((p) => (p.also ?? []).map((h) => <SpaceLink key={`link-${p.row}-${p.col}-${h.row}-${h.col}`} piece={p} to={h} fade={fade} />))}
    </div>
  );
}

/** Where a space's centre sits on the board, in percent of its width and height. */
const centreOf = (h: { row: number; col: number }) => ({ x: (h.col + (h.row % 2 === 1 ? 0.5 : 0) + 0.5) * W, y: h.row * ROW_STEP + H / 2 });

/**
 * The second space of a unit that takes two team spaces: the unit's cost ring and picture again, dimmed, so the
 * space reads as taken by the same unit (SpaceLink joins the two).
 */
function SecondSpace({ piece }: { piece: HexPiece }) {
  return (
    <span className="absolute inset-0">
      <span style={{ clipPath: HEX }} className={`absolute inset-[2%] opacity-70 ${COST_FILL[piece.unit.cost] ?? "bg-cost-1"}`} />
      <span style={{ clipPath: HEX }} className="absolute inset-[6.5%] bg-game-deep" />
      <span style={{ clipPath: HEX }} className="absolute inset-[8.5%] opacity-45">
        <UnitPortrait unit={piece.unit} card={false} sizes="(min-width: 1024px) 80px, 40px" className="absolute inset-0" />
      </span>
    </span>
  );
}

/** A band in the unit's cost colour across the edge between a two-space unit's spaces, so the pair reads as one unit. */
function SpaceLink({ piece, to, fade }: { piece: HexPiece; to: { row: number; col: number }; fade: boolean }) {
  const a = centreOf(piece);
  const b = centreOf(to);
  return (
    <span
      aria-hidden="true"
      style={{ left: `${(a.x + b.x) / 2}%`, top: `${(a.y + b.y) / 2}%`, width: `${W * 0.42}%`, height: `${H * 0.16}%` }}
      className={`pointer-events-none absolute z-[5] -translate-1/2 rounded-full ring-2 ring-game-deep ${COST_FILL[piece.unit.cost] ?? "bg-cost-1"} ${
        fade ? `transition-opacity duration-300 ${piece.hidden ? "opacity-0" : ""}` : ""
      }`}
    />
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
/**
 * A `lit` board (the game-screen picture, where the board is the stage): each space a recessed tile, its rim
 * lit from the top and its face a deep blue that brightens a little toward your side, so units stand out.
 */
const ROW_LIGHT_LIT = ["from-ink/[0.07]", "from-ink/[0.085]", "from-ink/[0.1]", "from-ink/[0.12]"];

function Hex({
  piece,
  inviting,
  aimed = false,
  lit,
  row,
  glowing = false,
  interactive = false,
}: {
  piece: HexPiece | undefined;
  inviting: boolean;
  /** A drag would land here: the space swells a little. */
  aimed?: boolean;
  lit: boolean;
  row: number;
  glowing?: boolean;
  /** The space is a button: it answers the pointer (a light on hover, a lift for a unit). */
  interactive?: boolean;
}) {
  if (!piece && glowing) {
    return (
      <span aria-hidden="true" className="absolute inset-[5%]">
        <span style={{ clipPath: HEX }} className="absolute inset-0 bg-accent/45" />
        <span style={{ clipPath: HEX }} className="absolute inset-[6%] bg-radial from-accent/10 to-accent/25" />
      </span>
    );
  }
  if (!piece) {
    return (
      <span
        aria-hidden="true"
        className={`absolute inset-[5%] transition-[scale] duration-150 ease-snap ${aimed ? "scale-[1.06]" : ""}`}
      >
        {lit ? (
          <>
            {/* A rim lit from the top, then a deep face with a soft light in its upper middle. */}
            <span style={{ clipPath: HEX }} className="absolute inset-0 bg-gradient-to-b from-ink/[0.3] via-ink/[0.12] to-ink/[0.05]" />
            <span style={{ clipPath: HEX }} className="absolute inset-[3.5%] bg-gradient-to-b from-game-navy-hi to-game-deep" />
            <span
              style={{ clipPath: HEX }}
              className={`absolute inset-[3.5%] bg-radial-[at_50%_30%] to-transparent to-70% ${ROW_LIGHT_LIT[row] ?? ROW_LIGHT_LIT[0]}`}
            />
          </>
        ) : (
          <>
            {/* A lighter rim, then the face with a faint glow in its middle. */}
            <span style={{ clipPath: HEX }} className="absolute inset-0 bg-ink/[0.12]" />
            <span
              style={{ clipPath: HEX }}
              className={`absolute inset-[3%] bg-radial from-ink/[0.07] to-transparent to-75% ${ROW_LIGHT[row] ?? ROW_LIGHT[0]}`}
            />
          </>
        )}
        {/* Something is held (or a drag aims here): the space lights up as a place to put it. Opacity only. */}
        <span
          style={{ clipPath: HEX }}
          className={`absolute inset-0 transition-opacity duration-150 ${lit ? "bg-radial from-ink/[0.32] to-ink/[0.14]" : "bg-ink/[0.16]"} ${
            inviting ? "opacity-100" : "opacity-0"
          } ${interactive && !inviting ? "group-hover/hex:opacity-50" : ""}`}
        />
      </span>
    );
  }
  const { unit, held, marked } = piece;
  // Stars below 2 draw no mark (callers pass 0 to hide a 2-star too, as boards that only point out 3-stars do).
  const stars = Math.max(0, unit.stars ?? 1);
  const items = unit.items ?? [];
  return (
    <span
      aria-hidden="true"
      data-piece={piece.id}
      className={`absolute inset-0 ${interactive ? "transition-[translate,scale] duration-150 ease-snap" : ""} ${
        held ? "scale-[1.06]" : interactive ? "group-hover/hex:-translate-y-[4%]" : ""
      }`}
    >
      {/* The unit's shadow on its space (deeper while it is lifted). */}
      <span
        className={`absolute inset-x-[14%] -bottom-[3%] h-[16%] rounded-full bg-radial to-transparent to-70% ${held ? "from-game-deep" : "from-game-deep/80"}`}
      />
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
        className={`absolute inset-[2%] ${held ? "bg-accent" : (COST_FILL[unit.cost] ?? "bg-cost-1")}`}
      />
      {/* On the lit board the cost ring catches the light along its top edge. */}
      {lit && !held && <span style={{ clipPath: HEX }} className="absolute inset-[2%] bg-gradient-to-b from-ink/50 via-transparent via-40% to-game-deep/40" />}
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
      {/* A gold flash for a star-up, played by the practice round when copies join (invisible otherwise). */}
      {lit && <span data-burst style={{ clipPath: HEX }} className="pointer-events-none absolute -inset-[6%] bg-radial from-game-tier-gold/0 via-game-tier-gold/70 to-game-tier-gold/0 opacity-0" />}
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
