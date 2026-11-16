"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { Collapse } from "@/components/ui/Collapse";
import type { BoardPiece } from "@/lib/boards/derive";
import type { GuidedLayout } from "@/lib/boards/positioning-text";
import { BUILD_STEPS, type Hex } from "@/lib/boards/positioning";
import { baseName } from "@/lib/sets/catalog";

/**
 * A recommended board's positioning, guided (lib/boards/positioning-text builds
 * what it shows): the board with name tags and its Front and Back edges, and,
 * docked under it in the same frame, a "Build it in 3 steps" control (build
 * the frontline, then position and protect the carries, then the remaining
 * units: each step shows the units the positioning engine picked for it,
 * with the step's one-line reason).
 *
 * It opens with every unit shown and the steps as a control: the Boards panel
 * is a reference players come back to for the finished board, so the full
 * answer comes first (and is there before the page's script runs); the
 * steps are a walk-through for whoever wants it. The picture is decoration
 * for screen readers, which get the units row by row in a hidden list
 * instead. Motion is CSS only, so reduced motion makes it instant.
 */

/** Only 3-star units get a star marker: upgrading to 2 stars is implied, but a 3-star changes how the board is played. */
const SHOWN_STARS = 3;

/* Where a space sits on HexBoard's picture, in percent of the board (keep in step with components/game/HexBoard). */
const COLS = 7;
const ROWS_TALL = 1 + (4 - 1) * 0.75;
const SPACE_W = 100 / (COLS + 0.5);
const SPACE_H = 100 / ROWS_TALL;
/** A tag's top edge, as a share of its space's height: just above the space's bottom point. */
const TAG_AT = 0.8;
const ROW_WORD = ["Front row", "Second row", "Third row", "Back row"];
const ROLE_WORD = { carry: "carry", tank: "main tank" } as const;

const centreX = (h: Hex) => h.col + (h.row % 2 === 1 ? 0.5 : 0) + 0.5;
/** The middle of a unit's spaces across the board, in spaces. */
const midX = (hexes: Hex[]) => hexes.reduce((n, h) => n + centreX(h), 0) / hexes.length;

/**
 * How wide a unit's name tag may be, in spaces: centred on its spaces, it reaches half a space toward a
 * taken neighbour in the row and a whole space toward an empty one, never past the board's edge.
 */
function tagSpan(hexes: Hex[], taken: ReadonlySet<string>): number {
  const row = hexes[0].row;
  const cols = hexes.map((h) => h.col);
  const centre = midX(hexes);
  const half = hexes.length / 2;
  const room = (dir: -1 | 1) => {
    const edge = dir < 0 ? centre - half : COLS + 0.5 - centre - half;
    const next = dir < 0 ? Math.min(...cols) - 1 : Math.max(...cols) + 1;
    return Math.max(0, Math.min(edge, taken.has(`${row}-${next}`) ? 0.5 : 1));
  };
  return hexes.length + 2 * Math.min(room(-1), room(1));
}

const pick = (on: boolean) =>
  `min-h-11 rounded-control px-3 py-1.5 text-left text-sm leading-tight font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
    on ? "bg-raised text-ink ring-2 ring-accent" : "bg-surface text-ink-muted ring-1 ring-line hover:bg-raised hover:text-ink"
  }`;

export function GuidedBoard({
  pieces,
  guide,
  lessonHref = "/lessons/quick-start/positioning",
}: {
  pieces: Pick<BoardPiece, "unit" | "stars">[];
  guide: GuidedLayout;
  /** The positioning lesson the line under the board points to; null leaves the link out (on that lesson itself). */
  lessonHref?: string | null;
}) {
  const id = useId();
  /** The build step shown up to (0 to 2), or null: every unit shown. */
  const [step, setStep] = useState<number | null>(null);
  /** The last step shown, kept while its line folds away after "Show all". */
  const [lastStep, setLastStep] = useState(0);
  const choose = (next: number | null) => {
    setStep(next);
    if (next !== null) setLastStep(next);
  };

  const stepIndex = (u: GuidedLayout["units"][number]) => BUILD_STEPS.indexOf(u.step);
  const shown = guide.units.filter((u) => step === null || stepIndex(u) <= step);
  const shownSet = new Set(shown.map((u) => u.piece));
  const name = (piece: number) => baseName(pieces[piece].unit.name);

  const hexPieces: HexPiece[] = guide.units.map((u) => {
    const p = pieces[u.piece];
    return {
      row: u.hexes[0].row,
      col: u.hexes[0].col,
      // Items are listed beside the board (ItemHolders), so the picture stays units, positions and 3-stars.
      unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: [] },
      hidden: !shownSet.has(u.piece),
      // The step's new units are outlined.
      marked: step !== null && stepIndex(u) === step,
    };
  });
  const taken = new Set(shown.flatMap((u) => u.hexes.map((h) => `${h.row}-${h.col}`)));

  const shownStep = guide.steps[step ?? lastStep];
  const edge = "m-0 flex items-center gap-2 text-sm font-bold text-ink-muted";
  // For screen readers: the units row by row, front first, left to right (the picture itself is hidden from them).
  const rows = [0, 1, 2, 3]
    .map((row) => ({
      row,
      units: shown
        .filter((u) => u.hexes[0].row === row)
        .sort((a, b) => a.hexes[0].col - b.hexes[0].col)
        .map((u) => `${name(u.piece)}${u.role ? ` (${ROLE_WORD[u.role]})` : ""}`),
    }))
    .filter((r) => r.units.length > 0);

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      {/* The board and its build steps as one framed piece: the board on top (the focus), the steps docked right under it. */}
      <div className="min-w-0 overflow-hidden rounded-card shadow-lift">
        <figure className="m-0 min-w-0">
          <div className="arena px-1.5 pt-2 pb-2.5 sm:px-4">
            <p aria-hidden="true" className={`${edge} mb-1.5`}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="shrink-0">
                <path d="M5 1 9.5 8.5h-9z" />
              </svg>
              Front (enemy side)
            </p>
            <div aria-hidden="true" className="relative">
              <HexBoard pieces={hexPieces} cardFocus={false} fade />
              {/* Name tags: as wide as the row leaves free, so tags in a row never touch. */}
              {guide.units.map((u) => {
                const hidden = !shownSet.has(u.piece);
                return (
                  <span
                    key={`tag-${u.piece}`}
                    style={{
                      left: `${midX(u.hexes) * SPACE_W}%`,
                      top: `${(u.hexes[0].row * 0.75 + TAG_AT) * SPACE_H}%`,
                      maxWidth: `calc(${SPACE_W * tagSpan(u.hexes, taken)}% - 2px)`,
                      fontSize: `clamp(0.625rem, calc(100cqw / ${COLS + 0.5} * 0.135), 0.75rem)`,
                    }}
                    className={`pointer-events-none absolute z-30 w-max -translate-x-1/2 truncate rounded-sm bg-paper/90 px-px leading-[1.35] font-bold tracking-tighter text-ink shadow-card transition-opacity duration-300 ${hidden ? "opacity-0" : ""}`}
                  >
                    {name(u.piece)}
                  </span>
                );
              })}
            </div>
            <p aria-hidden="true" className={`${edge} mt-4`}>
              Back
            </p>
          </div>
          <figcaption className="sr-only">
            <span>Positioning, front row first. </span>
            <ul>
              {rows.map((r) => (
                <li key={r.row}>
                  {ROW_WORD[r.row]}: {r.units.join(", ")}.
                </li>
              ))}
            </ul>
          </figcaption>
        </figure>
        <div role="group" aria-labelledby={`${id}-steps`} className="min-w-0 border-t border-line bg-sunken p-2 sm:px-3">
          <p id={`${id}-steps`} className="m-0 mb-1.5 px-0.5 text-sm font-bold text-ink">
            Build it in 3 steps
          </p>
          <div className="grid grid-cols-2 gap-1.5 @xl:grid-cols-4">
            {guide.steps.map((s, i) => (
              <button key={s.id} type="button" aria-pressed={step === i} onClick={() => choose(i)} className={`${pick(step === i)} flex items-center gap-2`}>
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular ${step !== null && i <= step ? "bg-accent text-on-accent" : "bg-paper text-ink-muted"}`}
                >
                  {i + 1}
                </span>
                <span className="min-w-0">{s.title}</span>
              </button>
            ))}
            <button type="button" aria-pressed={step === null} onClick={() => choose(null)} className={`${pick(step === null)} flex items-center justify-center`}>
              Show all
            </button>
          </div>
          {/* The step's one-line reason, under the buttons: folds open with a step and away with "Show all", below the press so nothing moves under the pointer. */}
          <div aria-live="polite">
            <Collapse open={step !== null}>
              <div className="mt-2 rounded-control bg-surface px-3 py-2 text-base leading-snug">
                <p className="m-0 text-sm font-bold text-accent">
                  Step {(step ?? lastStep) + 1} of 3: {shownStep.title}
                </p>
                <p className="m-0 mt-0.5 text-ink">{shownStep.line}</p>
              </div>
            </Collapse>
          </div>
        </div>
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
