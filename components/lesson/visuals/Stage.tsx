"use client";

import type { ReactNode } from "react";
import { ArrowRightIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import { focusRegion } from "@/lib/lessons/focus-regions";
import { useGuideTask } from "@/components/lesson/PictureGuide";

/** How a verdict caption reads: a good fit, nearly, or worth another go. */
export type Verdict = "good" | "okay" | "poor";

const VERDICT_LOOK: Record<Verdict, { box: string; mark: string }> = {
  good: { box: "bg-correct-tint", mark: "bg-correct text-correct-tint" },
  okay: { box: "bg-accent-tint", mark: "bg-accent text-accent-tint" },
  poor: { box: "bg-retry-tint", mark: "bg-paper text-retry" },
};

/**
 * Frame for an interactive lesson visual: a lit panel, the visual, then a
 * caption that updates as the player plays with it (read out politely).
 * `alt` describes the idea for anyone who cannot see the visual. `picture`
 * adds the small label that marks a picture drawn to look like the game
 * (a made-up example built from set data), so it is not mistaken for our
 * own controls. `verdict` turns the caption into a verdict box (tint and a
 * mark, never colour alone); `note` is the small print under it ("Example
 * numbers ..."), in the same place on every picture. A long note can fold
 * away behind `noteLabel` ("How the bars are worked out"), so it is there for
 * whoever wants it without adding to the first view. `region` marks the whole
 * frame as a part a reading card can point at (lib/lessons/focus-regions).
 * `labelAside` sits at the right of the picture label, on the same line (a
 * short status such as the round), and `controlsFirst` puts the controls
 * right under that line, above the picture, so the first thing to press is
 * in view on load (for a picture taller than its controls are worth waiting for).
 * Inside a lesson's guided picture (PictureGuide) the lesson's task line sits
 * under the label row as one quiet line, right over the first controls.
 */
export function Stage({
  alt,
  caption,
  children,
  controls,
  picture,
  verdict,
  note,
  noteLabel,
  region,
  labelAside,
  controlsFirst = false,
}: {
  alt: string;
  /** Label the visual as a picture of the game; a string replaces the default words. */
  picture?: boolean | string;
  /** Live caption, updated by the visual. */
  caption?: ReactNode;
  children: ReactNode;
  /** Buttons and inputs under the visual. */
  controls?: ReactNode;
  /** Show the caption as a verdict on what the player picked. */
  verdict?: Verdict | null;
  /** Small print under the caption. */
  note?: ReactNode;
  /** Folds the note away behind this label (a native disclosure, closed at first). */
  noteLabel?: string;
  /** The part name a reading card can point at for this whole frame. */
  region?: string;
  /** A short status at the right of the picture label, on its line. */
  labelAside?: ReactNode;
  /** The controls go above the picture instead of under it. */
  controlsFirst?: boolean;
}) {
  const look = verdict ? VERDICT_LOOK[verdict] : null;
  const task = useGuideTask();
  const controlRow = controls && (
    <div className={`flex flex-wrap items-center gap-2 ${controlsFirst ? "mb-3" : "mt-3 sm:mt-4"}`}>{controls}</div>
  );
  return (
    <figure
      {...(region ? focusRegion(region) : {})}
      className="m-0 rounded-card bg-surface p-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.95)] sm:p-5"
    >
      <p className="sr-only">{alt}</p>
      {picture && labelAside ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <PictureLabel text={typeof picture === "string" ? picture : undefined} className="mb-0" />
          {labelAside}
        </div>
      ) : (
        picture && <PictureLabel text={typeof picture === "string" ? picture : undefined} />
      )}
      {task && <p className="mt-0 mb-3 max-w-prose text-body leading-snug text-ink-muted">{task}</p>}
      {controlsFirst && controlRow}
      <div>{children}</div>
      {!controlsFirst && controlRow}
      {caption && (
        <figcaption
          aria-live="polite"
          className={`mt-3 flex items-start gap-3 rounded-control px-4 py-3 text-body leading-normal transition-colors duration-base sm:mt-4 ${look ? look.box : "bg-sunken"}`}
        >
          {look && (
            <span key={verdict} aria-hidden="true" className={`mt-0.5 flex size-6 shrink-0 animate-pop items-center justify-center rounded-full ${look.mark}`}>
              {verdict === "poor" ? <RetryIcon size={14} /> : <CheckIcon size={14} />}
            </span>
          )}
          <span className="min-w-0 flex-1">{caption}</span>
        </figcaption>
      )}
      {note &&
        (noteLabel ? (
          <details className="motion-details group mt-3 text-xs leading-snug text-ink-muted">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control font-bold underline underline-offset-4 hover:text-ink [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="inline-flex transition-[rotate] duration-fast group-open:rotate-90">
                <ArrowRightIcon size={14} />
              </span>
              {noteLabel}
            </summary>
            <p className="mt-1 mb-0">{note}</p>
          </details>
        ) : (
          <p className="mt-3 mb-0 text-xs leading-snug text-ink-muted">{note}</p>
        ))}
    </figure>
  );
}

/**
 * The dark ground a game picture sits on inside the frame: `deep` for
 * panels and bars, `arena` for a board.
 */
export function Scene({
  children,
  ground = "deep",
  className = "",
  region,
}: {
  children: ReactNode;
  ground?: "deep" | "arena";
  className?: string;
  /** The part name a reading card can point at (lib/lessons/focus-regions). */
  region?: string;
}) {
  return (
    <div {...(region ? focusRegion(region) : {})} className={`rounded-control p-3 sm:p-4 ${ground === "arena" ? "arena" : "bg-game-deep/70"} ${className}`}>
      {children}
    </div>
  );
}

/** A small label inside a game picture ("Bench", "Item parts on the bench"). */
export function SceneLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`m-0 text-xs font-bold text-ink-muted ${className}`}>{children}</p>;
}

/**
 * A button inside a picture: the picture's own controls (Win a fight, Combine the two parts, Level up). `primary`
 * is a raised tile with a short key edge that presses in; `quiet` is a flat outline for Start again and other
 * extras. Neither is yellow: yellow buttons are the lesson's next step, outside the picture.
 */
export function StageButton({
  children,
  onClick,
  disabled,
  tone = "primary",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "primary" | "quiet";
}) {
  const look =
    tone === "primary"
      ? "bg-raised text-ink shadow-press-quiet hover:bg-line-strong/70 active:translate-y-[3px] active:shadow-none"
      : "bg-transparent text-ink-muted ring-1 ring-line-strong ring-inset hover:bg-raised hover:text-ink active:translate-y-0.5";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control px-4 py-2 text-body font-bold transition-[translate,background-color,box-shadow,color] duration-fast ease-snap disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-muted disabled:shadow-none disabled:ring-1 disabled:ring-line ${look}`}
    >
      {children}
    </button>
  );
}

/** "Picture of the game" tag over a game-look visual. */
export function PictureLabel({ text = "Picture of the game · made-up example", className = "mb-3" }: { text?: string; className?: string }) {
  return (
    <p className={`${className} inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
      {text}
    </p>
  );
}
