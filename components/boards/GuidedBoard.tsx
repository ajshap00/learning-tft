"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { HexBoard, hexBox, type HexPiece } from "@/components/game/HexBoard";
import { play } from "@/components/game/motion";
import { useFlip } from "@/components/lesson/visuals/useFlip";
import type { BoardPiece } from "@/lib/boards/derive";
import type { StageDetail, StageTraitView, StageUnitFace } from "@/lib/boards/detail";
import type { GuidedLayout } from "@/lib/boards/positioning-text";
import type { StageId } from "@/lib/boards/stage-boards";
import { baseName, type ItemView, type UnitView } from "@/lib/sets/catalog";
import { TraitChip } from "./BoardParts";

/**
 * A recommended board's positioning (lib/boards/positioning places every
 * unit): the board with its Front and Back edges and, on the Boards panel,
 * Early / Mid / Late tabs above it (lib/boards/stage-boards builds them):
 * each tab shows the example board for that point in the game, its level and
 * stage, one plain sentence on what changed and why, and the traits it has
 * on. Late game (the finished board) is open first: the panel is a reference
 * players come back to for the finished board. Every tab draws stars and held
 * items, so nothing vanishes between tabs. A stage with nothing to show has no
 * tab (a plan that names no opener; a mid board that is the finished board).
 *
 * Between tabs, units that stay slide to their new space, new units grow in
 * with a small "New" dot (once a tab has been switched), and units sold since fade out where they stood
 * (the base motion token; under reduced motion the board just switches).
 * The picture is decoration for screen readers, which get the units row by
 * row, with their items, in a hidden caption. Without stages (a lesson) it is
 * the finished board alone.
 */

/** Only 3-star units get a star marker on the finished board alone (a lesson): upgrading to 2 stars is implied, but a 3-star changes how the board is played. */
const SHOWN_STARS = 3;

const ROW_WORD = ["Front row", "Second row", "Third row", "Back row"];
const ROLE_WORD = { carry: "carry", tank: "main tank" } as const;
const TAB_WORD: Record<StageId, string> = { early: "Early game", mid: "Mid game", late: "Late game" };

const tabLook = (on: boolean) =>
  `min-h-11 cursor-pointer rounded-control px-2 py-1.5 text-sm leading-tight font-bold transition-colors duration-fast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
    on ? "bg-raised text-ink ring-2 ring-accent" : "bg-surface text-ink-muted ring-1 ring-line hover:bg-raised hover:text-ink"
  }`;

/** A unit on the drawn board, from the finished board or a stage board. */
type Drawn = { key: string; unit: UnitView | StageUnitFace; stars: number; items: ItemView[]; row: number; col: number; role: "carry" | "tank" | null; isNew: boolean };

export function GuidedBoard({
  pieces,
  guide,
  stages = null,
  stageUnits = [],
  stageItems = [],
  traits = [],
  lessonHref = "/lessons/quick-start/positioning",
}: {
  pieces: (Pick<BoardPiece, "unit" | "stars"> & { items?: ItemView[] })[];
  guide: GuidedLayout;
  /** Early, Mid and Late boards (the Boards panel); none: the finished board alone. */
  stages?: StageDetail[] | null;
  /** Units the stage boards use beyond `pieces` (their refs count on from `pieces`). */
  stageUnits?: StageUnitFace[];
  /** Items the stage boards hand out beyond those the pieces hold (stage units name items by id). */
  stageItems?: ItemView[];
  /** Trait views for the stage chips: the board's traits list, then the traits only openers switch on. */
  traits?: StageTraitView[];
  /** The positioning lesson the line under the board points to; null leaves the link out (on that lesson itself). */
  lessonHref?: string | null;
}) {
  const id = useId();
  // The finished board (the last stage) opens first.
  const [tab, setTab] = useState(() => Math.max(0, (stages?.length ?? 1) - 1));
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const stage = stages?.[tab] ?? null;
  const tabbed = (stages?.length ?? 0) > 1;
  const unitOf = (ref: number) => (ref < pieces.length ? pieces[ref].unit : stageUnits[ref - pieces.length]);
  const itemById = new Map([...pieces.flatMap((p) => p.items ?? []), ...stageItems].map((i) => [i.id, i]));
  const itemsOf = (ids: string[] = []) => ids.flatMap((i) => itemById.get(i) ?? []);

  const drawn: Drawn[] = stage
    ? stage.units.map((u) => ({ key: `u${u.ref}`, unit: unitOf(u.ref), stars: u.stars, items: itemsOf(u.items), row: u.hex.row, col: u.hex.col, role: u.role ?? null, isNew: u.isNew ?? false }))
    : guide.units.map((u) => {
        const p = pieces[u.piece];
        return { key: `u${u.piece}`, unit: p.unit, stars: p.stars ?? 1, items: p.items ?? [], row: u.hexes[0].row, col: u.hexes[0].col, role: u.role, isNew: false };
      });
  // Units sold since the stage before: drawn where they stood, fading out over the new board.
  const [leaving, setLeaving] = useState<HexPiece[]>([]);
  // "New" dots only once a tab has been switched: the finished board opens as it always looked.
  const [switched, setSwitched] = useState(false);

  /**
   * A unit as the picture draws it. Every stage board shows stars and held items; the finished board alone (a lesson)
   * stays as it always was: 3-stars only, items left to the Items list.
   */
  const pictured = (d: Drawn, id?: string): HexPiece => {
    const alone = !stage;
    const stars = alone ? (d.stars >= SHOWN_STARS ? d.stars : 0) : d.stars;
    return { ...(id ? { id } : {}), row: d.row, col: d.col, unit: { ...d.unit, stars, items: alone ? [] : d.items } };
  };
  const hexPieces: HexPiece[] = drawn.map((d) => pictured(d, d.key));
  // Units that stay slide to their new space and new units grow in where they stand (transform only; none under reduced motion).
  useFlip(boardRef, "data-piece", tab, { enter: true, speed: "base" });
  useLayoutEffect(() => {
    const el = ghostRef.current;
    if (!el || leaving.length === 0) return;
    el.style.opacity = "0";
    play(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.96)" }], { speed: "base", id: "stage-leave" });
  }, [leaving]);

  const choose = (next: number) => {
    if (!stages || next === tab) return;
    const was = stages[tab];
    const now = stages[next];
    const gone = was.units.filter((u) => !now.units.some((n) => n.ref === u.ref));
    // No piece ids on these: the slide (useFlip) tracks only the units on the board.
    setLeaving(gone.map((u) => pictured({ key: `g${u.ref}`, unit: unitOf(u.ref), stars: u.stars, items: itemsOf(u.items), row: u.hex.row, col: u.hex.col, role: u.role ?? null, isNew: false })));
    setSwitched(true);
    setTab(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!stages) return;
    const last = stages.length - 1;
    const next = event.key === "ArrowRight" ? (tab + 1) % stages.length : event.key === "ArrowLeft" ? (tab + last) % stages.length : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    choose(next);
    tabRefs.current[next]?.focus();
  };

  const edge = "m-0 flex items-center gap-2 text-sm font-bold text-ink-muted";
  // For screen readers: the units row by row, front first, left to right, with their items (the picture itself is hidden from them).
  const rows = [0, 1, 2, 3]
    .map((row) => ({
      row,
      units: drawn
        .filter((d) => d.row === row)
        .sort((a, b) => a.col - b.col)
        .map((d) => {
          const role = d.role ? ` (${ROLE_WORD[d.role]})` : "";
          const stars = stage && d.stars >= 2 ? `, ${d.stars}-star` : "";
          const items = d.items.length > 0 ? `, holding ${d.items.map((i) => i.name).join(" and ")}` : "";
          return `${baseName(d.unit.name)}${role}${stars}${items}${d.isNew ? ", new" : ""}`;
        }),
    }))
    .filter((r) => r.units.length > 0);
  const newOnes = switched ? drawn.filter((d) => d.isNew) : [];

  const board = (
    <figure className="m-0 min-w-0">
      <div className="arena px-1.5 pt-2 pb-2.5 sm:px-4">
        <p aria-hidden="true" className={`${edge} mb-1.5`}>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="shrink-0">
            <path d="M5 1 9.5 8.5h-9z" />
          </svg>
          Front (enemy side)
        </p>
        <div aria-hidden="true" ref={boardRef} className="relative">
          <HexBoard pieces={hexPieces} cardFocus={false} />
          {leaving.length > 0 && (
            <div key={tab} ref={ghostRef} className="pointer-events-none absolute inset-0 motion-reduce:hidden">
              <HexBoard bare cardFocus={false} pieces={leaving} />
            </div>
          )}
          {/* A small "New" dot on each unit new in this stage. */}
          {newOnes.map((d) => (
            <span key={`n${d.key}-${tab}`} style={hexBox(d.row, d.col)} className="pointer-events-none absolute">
              <span className="absolute top-[8%] right-[12%] size-2.5 animate-pop rounded-full bg-accent ring-2 ring-game-deep sm:size-3" />
            </span>
          ))}
        </div>
        <p aria-hidden="true" className={`${edge} mt-1.5`}>
          Back
        </p>
      </div>
      <figcaption className="sr-only">
        <span>{stage ? `${TAB_WORD[stage.stage]} board, level ${stage.level}, ${stage.roundLabel}. ` : ""}Positioning, front row first. </span>
        <ul>
          {rows.map((r) => (
            <li key={r.row}>
              {ROW_WORD[r.row]}: {r.units.join(", ")}.
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      {/* The tabs, the board and what changed as one framed piece: the tabs docked on top, the board in the middle (the focus), the sentence and traits docked under it. */}
      <div className="min-w-0 overflow-hidden rounded-card shadow-lift">
        {stages && stage ? (
          <>
            <div className="min-w-0 border-b border-line bg-sunken p-2 sm:px-3">
              {/* One stage left (no opener, and a mid board that is the finished board): no switch, just its line. */}
              {tabbed && (
                <div role="tablist" aria-label="Example board by point in the game" className={`grid gap-1.5 ${stages.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {stages.map((s, i) => (
                    <button
                      key={s.stage}
                      ref={(el) => {
                        tabRefs.current[i] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`${id}-tab-${s.stage}`}
                      aria-selected={i === tab}
                      aria-controls={`${id}-panel`}
                      tabIndex={i === tab ? 0 : -1}
                      onClick={() => choose(i)}
                      onKeyDown={onKeyDown}
                      className={tabLook(i === tab)}
                    >
                      {TAB_WORD[s.stage]}
                    </button>
                  ))}
                </div>
              )}
              <p className={`m-0 flex flex-wrap items-center gap-x-3 px-0.5 text-sm text-ink-muted tabular ${tabbed ? "mt-1.5" : ""}`}>
                <span>
                  Level {stage.level} · {stage.roundLabel}
                </span>
                {newOnes.length > 0 && (
                  <span aria-hidden="true" className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-accent" />
                    New
                  </span>
                )}
              </p>
            </div>
            <div role={tabbed ? "tabpanel" : undefined} id={`${id}-panel`} aria-labelledby={tabbed ? `${id}-tab-${stage.stage}` : undefined}>
              {board}
              <div className="min-w-0 border-t border-line bg-sunken px-3 py-2.5" aria-live="polite">
                <p className="m-0 max-w-prose text-body leading-snug text-ink">{stage.sentence}</p>
                {stage.traitsOn.length > 0 && (
                  <ul aria-label="Traits switched on" className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0">
                    {stage.traitsOn.map((t) => {
                      const view = traits.find((v) => v.id === t.id);
                      return view ? <TraitChip key={t.id} trait={{ ...view, ...t, id: undefined, active: true }} /> : null;
                    })}
                  </ul>
                )}
              </div>
            </div>
          </>
        ) : (
          board
        )}
      </div>

      <p className="m-0 text-sm text-ink-muted">
        This is a starting position. Watch which unit gets hit first, then adjust.
        {lessonHref && (
          <>
            {" "}
            <Link
              href={lessonHref}
              className="rounded-sm font-bold text-ink underline decoration-ink-muted underline-offset-[0.2em] hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Positioning lesson
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
