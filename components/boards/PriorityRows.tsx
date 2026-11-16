import type { ReactNode } from "react";
import { SwordsIcon } from "@/components/game/icons";
import { ItemIcon } from "@/components/game/ItemIcon";
import type { BoardDetail } from "@/lib/boards/detail";
import { AUGMENT_CATEGORY_LABEL, type AugmentCategory } from "@/lib/boards/priority";

/**
 * The two compact rows under "How to play it" (owner, 2026-11-16): "Carousel
 * priority", the top three components as item icons with their short names,
 * numbered best first; and "Augment priority", Items, Combat and Economy,
 * numbered, each with our own small glyph and its word. Side by side on a
 * wide card, stacked on a narrow one. The labels link "Carousel" and
 * "Augment" to their glossary entries. An item icon opens its card on hover,
 * tap or focus (full name there and in its accessible name); its tap area is
 * 44px.
 */

const ROW_LABEL = "m-0 text-xs font-bold tracking-wide text-ink-muted uppercase";
const LINK =
  "rounded-sm text-inherit underline decoration-ink-muted decoration-dotted decoration-1 underline-offset-[0.2em] hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/* Our own glyphs on the site's 24-unit stroke grid (components/game/icons): never traced from another site or the game. */
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-7">
      {children}
    </svg>
  );
}

/** A small stack of coins: augments that pay gold. */
function CoinsGlyph() {
  return (
    <Glyph>
      <ellipse cx="12" cy="6.5" rx="6.5" ry="2.8" />
      <path d="M5.5 6.5v4.5c0 1.5 2.9 2.8 6.5 2.8s6.5-1.3 6.5-2.8V6.5" />
      <path d="M5.5 11v4.5c0 1.5 2.9 2.8 6.5 2.8s6.5-1.3 6.5-2.8V11" />
    </Glyph>
  );
}

/** An anvil: augments that hand out items or components. */
function AnvilGlyph() {
  return (
    <Glyph>
      <path d="M3.5 6.5h13.5c0 2.6-1.9 4.5-4.5 4.5h-1v2.5" />
      <path d="M3.5 6.5c0 2 1.6 3.5 3.6 3.5H9v3.5" />
      <path d="M8 13.5h5.5l2 4.5H6z" />
      <path d="M17 6.5h3.5" />
    </Glyph>
  );
}

const AUGMENT_GLYPH: Record<AugmentCategory, () => ReactNode> = {
  ECON: CoinsGlyph,
  ITEMS: AnvilGlyph,
  COMBAT: () => <SwordsIcon size={24} className="size-7" />,
};

/** A quiet chevron between two picks. */
function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" width={12} height={12} className={`shrink-0 text-ink-muted/70 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

/** The pick's place, small, beside it. */
function Rank({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-bold tabular text-ink-muted mt-3 ${BESIDE}`}>
      {n}
    </span>
  );
}

/*
 * Both rows share one geometry: the same padding, the label, then the picks in a 44px line, centred in the
 * row. Each pick is its place, a 28px picture in a 44px box and its word: the word sits beside the picture
 * once the row is 24rem wide (laptops, tablets), under it on a narrower row (phones), so three picks never
 * wrap; beside it, the box tucks 4px toward its place so the place, picture and word sit 8px apart. The line's bottom 8px reaches into the row's padding, so the pictures sit as far from the bottom
 * edge as the label does from the top.
 */
const PICK = "flex flex-col items-center @[24rem]:flex-row";
const WORD = "-mt-1.5 text-xs leading-tight font-bold text-ink @[24rem]:mt-0 @[24rem]:text-sm";
const LINE = "m-0 -mb-2 flex min-h-11 list-none items-center p-0";
/* Under the picture, the word leaves the place and chevron level with the picture, not the pair. */
const BESIDE = "self-start @[24rem]:mt-0 @[24rem]:self-center";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="@container flex min-w-0 flex-col justify-center rounded-control bg-sunken px-4 py-3">
      <p className="m-0 mb-1.5 leading-4">{label}</p>
      {children}
    </div>
  );
}

function Label({ word, rest, anchor, id }: { word: string; rest: string; anchor: string | undefined; id: string }) {
  return (
    <span id={id} className={ROW_LABEL}>
      {anchor ? (
        <a href={`/cheat-sheet#${anchor}`} className={LINK}>
          {word}
        </a>
      ) : (
        word
      )}{" "}
      {rest}
    </span>
  );
}

export function PriorityRows({ board, idBase }: { board: Pick<BoardDetail, "carousel" | "augmentOrder" | "anchors">; idBase: string }) {
  const { carousel, augmentOrder, anchors } = board;
  if (carousel.length === 0 && augmentOrder.length === 0) return null;
  return (
    <div className="grid gap-3 @3xl:grid-cols-2">
      {carousel.length > 0 && (
        <Row label={<Label word="Carousel" rest="priority" anchor={anchors.carousel} id={`${idBase}-carousel`} />}>
          {/* The three components kept together, a chevron between each. */}
          <ol aria-labelledby={`${idBase}-carousel`} className={`${LINE} gap-x-1`}>
            {carousel.map(({ item, short }, i) => (
              <li key={item.id} className="flex items-center gap-1">
                {i > 0 && <Chevron className={`mx-0.5 mt-4 ${BESIDE}`} />}
                <Rank n={i + 1} />
                <span className={PICK}>
                  {/* p-2 around the 28px picture: a 44px area to tap for its card. */}
                  <ItemIcon item={item} size={28} focusable className="p-2 @[24rem]:-ml-1" />
                  <span aria-hidden="true" className={WORD}>
                    {short}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Row>
      )}
      {augmentOrder.length > 0 && (
        <Row label={<Label word="Augment" rest="priority" anchor={anchors.augment} id={`${idBase}-augment`} />}>
          {/* Spread evenly across the row: each later pick takes an equal share of the room, its chevron centred in it. */}
          <ol aria-labelledby={`${idBase}-augment`} className={`${LINE} max-w-[30rem] gap-x-1`}>
            {augmentOrder.map((kind, i) => {
              const Icon = AUGMENT_GLYPH[kind];
              return (
                <li key={kind} className={`flex items-center gap-1 ${i > 0 ? "flex-1" : ""}`}>
                  {i > 0 && (
                    <span className={`flex min-w-3 flex-1 justify-center mt-4 ${BESIDE}`}>
                      <Chevron />
                    </span>
                  )}
                  <Rank n={i + 1} />
                  <span className={PICK}>
                    <span className="flex size-11 items-center justify-center text-accent @[24rem]:-ml-1">
                      <Icon />
                    </span>
                    <span className={WORD}>
                      <span className="sr-only">{`${i + 1}. `}</span>
                      {AUGMENT_CATEGORY_LABEL[kind]}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </Row>
      )}
    </div>
  );
}
