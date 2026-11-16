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
    <svg aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-6 @3xl:size-7">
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
  COMBAT: () => <SwordsIcon size={24} className="size-6 @3xl:size-7" />,
};

/** A quiet chevron between two picks. */
function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" width={12} height={12} className="shrink-0 text-ink-muted/70" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

/** The pick's place, small, beside it. */
function Rank({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-bold tabular text-ink-muted">
      {n}
    </span>
  );
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-control bg-sunken px-3.5 py-2.5">
      <p className="m-0 mb-1.5">{label}</p>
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
    <div className="mt-4 grid gap-2 @3xl:grid-cols-2 @3xl:gap-3">
      {carousel.length > 0 && (
        <Row label={<Label word="Carousel" rest="priority" anchor={anchors.carousel} id={`${idBase}-carousel`} />}>
          <ol aria-labelledby={`${idBase}-carousel`} className="m-0 flex list-none flex-wrap items-center gap-x-1.5 gap-y-1 p-0">
            {carousel.map(({ item, short }, i) => (
              <li key={item.id} className="flex items-center gap-1.5">
                {i > 0 && <Chevron />}
                <Rank n={i + 1} />
                <span className="flex flex-col items-center">
                  {/* p-2 around the 28px picture: a 44px area to tap for its card. */}
                  <ItemIcon item={item} size={28} focusable className="p-2" />
                  <span aria-hidden="true" className="-mt-1.5 text-xs leading-tight font-bold text-ink">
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
          <ol aria-labelledby={`${idBase}-augment`} className="m-0 flex min-h-11 list-none flex-wrap items-center gap-x-1.5 gap-y-1 p-0">
            {augmentOrder.map((kind, i) => {
              const Icon = AUGMENT_GLYPH[kind];
              return (
                <li key={kind} className="flex items-center gap-1.5">
                  {i > 0 && <Chevron />}
                  <Rank n={i + 1} />
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    <span className="text-accent">
                      <Icon />
                    </span>
                    <span>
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
