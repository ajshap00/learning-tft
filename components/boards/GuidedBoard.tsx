"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import type { BoardPiece } from "@/lib/boards/derive";
import type { GuidedLayout } from "@/lib/boards/positioning-text";
import { BUILD_STEPS, type Hex } from "@/lib/boards/positioning";
import { baseName } from "@/lib/sets/catalog";

/**
 * A recommended board's positioning, guided (lib/boards/positioning-text builds
 * what it shows): the board with name tags and its Front and Back edges, a
 * "Build it in 3 steps" control (the front line, then the carry and its cover,
 * then the rest, each step's units appearing with their reasons), and a toggle
 * for the "If they have divers or assassins" layout when the board has one.
 * Tapping, clicking or focusing a unit shows its one-line reason under the board.
 *
 * It opens with every unit shown and the steps as a control: the Boards panel
 * is a reference players come back to for the finished board, so the full
 * answer comes first (and is there before the page's script runs); the
 * steps are a walk-through for whoever wants it.
 *
 * Keyboard: the board is one tab stop; the arrow keys move between units in
 * build order (Home and End jump to the first and last), and focus shows the
 * unit's reason. Motion is CSS only, so reduced motion makes it instant.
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
const ROLE_WORD = { carry: "Carry", tank: "Main tank" } as const;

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

/** "Name: why" with the name in bold. */
function ReasonLine({ text }: { text: string }) {
  const at = text.indexOf(": ");
  if (at < 0) return <>{text}</>;
  return (
    <>
      <strong className="font-bold text-ink">{text.slice(0, at)}</strong>
      <span className="text-ink-muted">: {text.slice(at + 2)}</span>
    </>
  );
}

const pick = (on: boolean) =>
  `min-h-11 rounded-control px-3 py-1.5 text-left text-sm leading-tight font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
    on ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink-muted ring-1 ring-line hover:bg-raised hover:text-ink"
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
  const [divers, setDivers] = useState(false);
  /** The unit whose reason is shown (an index into `pieces`). */
  const [selected, setSelected] = useState<number | null>(null);
  /** The unit that holds the board's one tab stop. */
  const [stop, setStop] = useState<number | null>(null);
  const buttons = useRef(new Map<number, HTMLButtonElement>());

  const diversOn = divers && guide.divers !== null;
  const spotOf = new Map(guide.units.map((u) => [u.piece, { hexes: u.hexes, text: u.text, moved: false }]));
  if (diversOn) for (const s of guide.divers!) spotOf.set(s.piece, s);
  const stepIndex = (u: GuidedLayout["units"][number]) => BUILD_STEPS.indexOf(u.step);
  const shown = guide.units.filter((u) => step === null || stepIndex(u) <= step);
  const shownSet = new Set(shown.map((u) => u.piece));
  const name = (piece: number) => baseName(pieces[piece].unit.name);

  const hexPieces: HexPiece[] = guide.units.map((u) => {
    const spot = spotOf.get(u.piece)!;
    const p = pieces[u.piece];
    return {
      row: spot.hexes[0].row,
      col: spot.hexes[0].col,
      also: spot.hexes.slice(1),
      // Items are listed beside the board (ItemHolders), so the picture stays units, positions and 3-stars.
      unit: { ...p.unit, stars: (p.stars ?? 0) >= SHOWN_STARS ? p.stars : 0, items: [] },
      hidden: !shownSet.has(u.piece),
      // The step's new units, and the units the divers layout moves, are outlined.
      marked: (step !== null && stepIndex(u) === step) || spot.moved,
    };
  });
  const taken = new Set(shown.flatMap((u) => spotOf.get(u.piece)!.hexes.map((h) => `${h.row}-${h.col}`)));

  const tabStop = stop !== null && shownSet.has(stop) ? stop : (shown[0]?.piece ?? null);
  const focusUnit = (piece: number) => {
    setStop(piece);
    buttons.current.get(piece)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = shown.findIndex((u) => u.piece === tabStop);
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (at + 1) % shown.length
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (at - 1 + shown.length) % shown.length
      : e.key === "Home" ? 0
      : e.key === "End" ? shown.length - 1
      : null;
    if (e.key === "Escape") setSelected(null);
    if (to === null || shown.length === 0) return;
    e.preventDefault();
    focusUnit(shown[to].piece);
  };
  const choose = (next: number | null) => {
    setStep(next);
    // A unit hidden by the new step loses its reason.
    if (selected !== null && next !== null && stepIndex(guide.units.find((u) => u.piece === selected)!) > next) setSelected(null);
  };

  const current = step === null ? null : guide.steps[step];
  const stepUnits = current ? shown.filter((u) => u.step === current.id) : [];
  const chosen = selected !== null && shownSet.has(selected) ? guide.units.find((u) => u.piece === selected)! : null;
  const edge = "m-0 flex items-center gap-2 text-sm font-bold text-ink-muted";
  // Names row by row, front first, left to right: on a narrow board, where a tag can only hold part of a long name.
  const rows = [0, 1, 2, 3]
    .map((row) => ({
      row,
      names: shown
        .filter((u) => spotOf.get(u.piece)!.hexes[0].row === row)
        .sort((a, b) => spotOf.get(a.piece)!.hexes[0].col - spotOf.get(b.piece)!.hexes[0].col)
        .map((u) => name(u.piece)),
    }))
    .filter((r) => r.names.length > 0);

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      {/* The steps sit above the board, so a press changes what is right below it. */}
      <div role="group" aria-labelledby={`${id}-steps`} className="min-w-0">
        <p id={`${id}-steps`} className="m-0 mb-1.5 text-sm font-bold text-ink">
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
      </div>

      <figure className="m-0 min-w-0">
        <div className="arena rounded-card px-1.5 pt-2 pb-2.5 shadow-lift sm:px-4">
          <p aria-hidden="true" className={`${edge} mb-1.5`}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="shrink-0">
              <path d="M5 1 9.5 8.5h-9z" />
            </svg>
            Front (enemy side)
          </p>
          <div className="relative">
            <div aria-hidden="true">
              <HexBoard pieces={hexPieces} cardFocus={false} fade />
            </div>
            {/* Name tags, over the unit buttons so a picked unit's ring never hides its name: as wide as the row leaves free, so tags in a row never touch (the row list below has every name whole). */}
            {guide.units.map((u) => {
              const hexes = spotOf.get(u.piece)!.hexes;
              const hidden = !shownSet.has(u.piece);
              return (
                <span
                  key={`tag-${u.piece}`}
                  aria-hidden="true"
                  style={{
                    left: `${midX(hexes) * SPACE_W}%`,
                    top: `${(hexes[0].row * 0.75 + TAG_AT) * SPACE_H}%`,
                    maxWidth: `calc(${SPACE_W * tagSpan(hexes, taken)}% - 2px)`,
                    fontSize: `clamp(0.625rem, calc(100cqw / ${COLS + 0.5} * 0.135), 0.75rem)`,
                  }}
                  className={`pointer-events-none absolute z-30 w-max -translate-x-1/2 truncate rounded-sm bg-paper/90 px-px leading-[1.35] font-bold tracking-tighter text-ink shadow-card transition-opacity duration-300 ${hidden ? "opacity-0" : ""}`}
                >
                  {name(u.piece)}
                </span>
              );
            })}
            {/* The units as buttons over their spaces, in build order: one tab stop, arrow keys between them. */}
            <div
              role="group"
              aria-label="Units on the board, front row at the top. Arrow keys move between them; each shows why it stands there."
              onKeyDown={onKey}
              className="absolute inset-0 z-20"
            >
              {shown.map((u) => {
                const hexes = spotOf.get(u.piece)!.hexes;
                const on = chosen?.piece === u.piece;
                return (
                  <button
                    key={u.piece}
                    ref={(el) => {
                      if (el) buttons.current.set(u.piece, el);
                      else buttons.current.delete(u.piece);
                    }}
                    type="button"
                    tabIndex={u.piece === tabStop ? 0 : -1}
                    aria-pressed={on}
                    aria-label={`${name(u.piece)}, ${ROW_WORD[hexes[0].row].toLowerCase()}${u.role ? `, ${ROLE_WORD[u.role].toLowerCase()}` : ""}`}
                    aria-describedby={`${id}-reason`}
                    onFocus={() => {
                      setStop(u.piece);
                      setSelected(u.piece);
                    }}
                    onClick={() => setSelected(u.piece)}
                    style={{
                      left: `${midX(hexes) * SPACE_W}%`,
                      top: `${(hexes[0].row * 0.75 + 0.5) * SPACE_H}%`,
                      width: `${SPACE_W * hexes.length * 0.92}%`,
                      height: `${SPACE_H * 0.8}%`,
                    }}
                    className={`absolute min-h-11 min-w-11 -translate-1/2 cursor-pointer rounded-full bg-transparent transition-shadow duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                      on ? "ring-3 ring-accent" : "hover:ring-2 hover:ring-ink/60"
                    }`}
                  />
                );
              })}
            </div>
          </div>
          <p aria-hidden="true" className={`${edge} mt-4`}>
            Back
          </p>
        </div>
        <ul aria-hidden="true" className="m-0 mt-2 list-none space-y-0.5 p-0 text-sm leading-snug text-ink-muted @lg:hidden">
          {rows.map((r) => (
            <li key={r.row}>
              <span className="font-bold text-ink">{ROW_WORD[r.row]}:</span> {r.names.join(", ")}
            </li>
          ))}
        </ul>
      </figure>

      {/* The reason line and the step's lines: room kept for one line, so the page does not jump when a unit is picked. */}
      <div id={`${id}-reason`} aria-live="polite" className="min-h-12 rounded-control bg-sunken px-3.5 py-2.5 text-base leading-snug">
        {current && (
          <div className="mb-2 last:mb-0">
            <p className="m-0 text-sm font-bold text-accent">
              Step {(step ?? 0) + 1} of 3: {current.title}
            </p>
            <p className="m-0 mt-0.5 text-ink">{current.line}</p>
            {stepUnits.length > 0 && (
              <ul className="m-0 mt-1.5 list-none space-y-1 p-0">
                {stepUnits.map((u) => (
                  <li key={u.piece} className={`flex gap-2 ${chosen?.piece === u.piece ? "rounded-sm ring-2 ring-accent ring-offset-2 ring-offset-sunken" : ""}`}>
                    <span aria-hidden="true" className="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-accent" />
                    <span className="min-w-0">
                      <ReasonLine text={spotOf.get(u.piece)!.text} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {chosen && !(current && chosen.step === current.id) ? (
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            {chosen.role && <span className="shrink-0 rounded-full bg-accent-tint px-2 py-0.5 text-[0.8125rem] font-bold text-accent">{ROLE_WORD[chosen.role]}</span>}
            <span className="min-w-0">
              <ReasonLine text={spotOf.get(chosen.piece)!.text} />
            </span>
          </p>
        ) : (
          !current && <p className="m-0 text-ink-muted">Tap a unit to see why it stands there.</p>
        )}
      </div>

      {guide.divers && (
        <div className="flex min-w-0 flex-col gap-1.5">
          <button
            type="button"
            aria-pressed={divers}
            onClick={() => setDivers(!divers)}
            className="flex min-h-11 w-fit max-w-full items-center gap-3 rounded-control py-1.5 pr-3 pl-1.5 text-left text-base font-bold text-ink hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {/* A switch: the knob slides right and the track lights when the divers layout is on. */}
            <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 ${divers ? "bg-accent" : "bg-line-strong"}`}>
              <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-ink shadow-card transition-transform duration-150 ${divers ? "translate-x-5" : ""}`} />
            </span>
            If their jumpers go for the unit furthest back
          </button>
          {divers && guide.diversLine && <p className="m-0 text-sm text-ink-muted">{guide.diversLine}</p>}
        </div>
      )}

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
