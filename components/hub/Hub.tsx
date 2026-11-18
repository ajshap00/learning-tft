import type { CSSProperties, ReactNode } from "react";
import { CheckIcon } from "@/components/lesson/icons";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { LevelProgress } from "@/lib/lessons/hub";
import { lookOf } from "./looks";

export { ProgressBar };

// The parts the hub pages share (the lessons hub, lesson/LessonIndexBoard, and
// the quizzes hub, quiz/QuizHub): the next-up panel, the progress bar and a
// level's meter, a lane's ground and its heading. Presentational only: each page works out its own
// progress and passes it in.

/**
 * A level's card ground (atmosphere layer, 2026-11-18): a diagonal wash of its colour from the top-left
 * corner (`wash`, or `washStrong` on the one "next" card), plus a faint return of its texture in the
 * opposite corner, fading out before the text. Put it first inside a `relative isolate` card (or a header
 * band within one); it fills its host and keeps its corners. Decorative, never behind pink or marker text.
 */
export function LevelGround({
  t,
  strong = false,
  edge = false,
  className = "inset-0",
}: {
  t: number;
  strong?: boolean;
  /** The level's 3px top edge: a straight bar along the top, kept clear of the rounded corners. */
  edge?: boolean;
  className?: string;
}) {
  const look = lookOf(t);
  const texture = {
    "--c": look.color,
    background: look.texture,
    maskImage: "radial-gradient(60% 90% at 100% 0%, black, transparent 75%)",
  } as CSSProperties;
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute -z-10 rounded-[inherit] ${className}`}>
      <span className={`absolute inset-0 rounded-[inherit] bg-linear-135 to-transparent to-70% ${strong ? look.washStrong : look.wash}`} />
      <span className="absolute inset-0 rounded-[inherit] opacity-[0.14]" style={texture} />
      {edge && <span className={`absolute inset-x-5 top-0 h-[3px] rounded-b-full ${look.bg}`} />}
    </span>
  );
}

/**
 * The next thing to open, big: an icon tile, an optional small label over a
 * title and a line, then the actions (the page's one yellow button) and a
 * short "where this sits" line.
 * On its level's stronger wash with the 2px yellow ring (the one "next" card); hidden until stored progress has loaded.
 */
export function NextPanel({
  ready,
  ground,
  srTitle,
  icon,
  iconClass,
  label,
  title,
  subtitle,
  aside,
  children,
}: {
  ready: boolean;
  /** The level whose ground it sits on (and then it wears the "next" ring); none for a panel that belongs to no level. */
  ground?: number;
  /** The panel's heading for screen readers ("Your next lesson"). */
  srTitle: string;
  icon: ReactNode;
  /** The icon tile's tint and colour classes. */
  iconClass: string;
  /** Optional: a short line over the title saying where it sits ("First lesson in Advanced"). */
  label?: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  /** The actions row: buttons, then the muted "where this sits" line. */
  children: ReactNode;
  /** Optional: a short summary beside the panel's content from `lg` (under it below), after a hairline. */
  aside?: ReactNode;
}) {
  const main = (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-4 sm:gap-x-6">
      <span aria-hidden="true" className={`inline-flex size-16 items-center justify-center rounded-card shadow-highlight sm:size-24 ${iconClass}`}>
        {icon}
      </span>
      <div className="min-w-0 self-center">
        {label && <p className="mb-1 text-small font-bold text-ink-muted">{label}</p>}
        <p className="text-h2 text-balance">{title}</p>
        <p className="mt-1.5 text-body leading-snug text-ink-muted">{subtitle}</p>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-x-5 gap-y-3 sm:col-start-2 sm:col-span-1">{children}</div>
    </div>
  );
  return (
    <section
      aria-labelledby="hub-next-title"
      className={`gloss flex flex-col justify-center rounded-card bg-raised p-5 sm:p-7 ${ground !== undefined ? "ring-2 ring-accent" : ""} ${ready ? "animate-rise" : "opacity-0"}`}
    >
      {ground !== undefined && <LevelGround t={ground} strong />}
      <h2 id="hub-next-title" className="sr-only">
        {srTitle}
      </h2>
      {aside ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center lg:gap-8">
          {main}
          <div className="border-t border-line pt-4 lg:border-t-0 lg:border-l lg:py-1 lg:pt-0 lg:pl-8">{aside}</div>
        </div>
      ) : (
        main
      )}
    </section>
  );
}

/** A finished lane's status in the meter: a check and a word. */
export function MeterDone({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold text-correct">
      <CheckIcon size={14} /> {children}
    </span>
  );
}

/**
 * A level's lessons done as a bar in its accent and a short count: "Not
 * started · 10 lessons", "4 of 10 lessons done", or a green check with "All 9
 * lessons done" (never "Passed": that belongs to the final quiz). The line
 * keeps its height, blank, until stored progress is `ready`.
 */
export function LevelMeter({ t, progress, ready, className = "" }: { t: number; progress: LevelProgress; ready: boolean; className?: string }) {
  const look = lookOf(t);
  const { done, total, state } = progress;
  return (
    <span className={`flex flex-col items-start gap-1.5 ${className}`}>
      <ProgressBar share={total > 0 ? done / total : 0} fill={look.bg} ready={ready} className="w-20 shrink-0 sm:w-32" />
      {/* The count sits under the bar at every width (2026-11-18), so it arriving after stored progress loads never re-wraps the row; never broken mid-phrase. */}
      <span className="min-h-5 text-small leading-tight font-bold whitespace-nowrap text-ink-muted tabular">
        {!ready ? (
          ""
        ) : state === "complete" ? (
          <MeterDone>All {total} lessons done</MeterDone>
        ) : state === "partial" ? (
          `${done} of ${total} lessons done`
        ) : (
          `Not started · ${total} lessons`
        )}
      </span>
    </span>
  );
}

/**
 * A lane's heading: its number tile (filled with the level's colour, the number in Bungee: atmosphere,
 * 2026-11-18), then the level as a small dot and its name in its colour at body size (the semantic layer
 * keeps the 2026-11-16 rule: never a large coloured heading), then the lane's title.
 */
export function LaneTitle({ id, t, level, title, className }: { id: string; t: number; level: string; title: string; className?: string }) {
  const look = lookOf(t);
  return (
    <h2 id={id} className={className}>
      <span aria-hidden="true" className={`inline-flex size-12 shrink-0 items-center justify-center rounded-control font-display text-2xl shadow-highlight ${look.badge}`}>
        {t + 1}
      </span>
      <span className={`mt-3 flex items-center gap-2 text-body leading-tight font-bold ${look.text}`}>
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${look.bg}`} />
        {level}
      </span>
      <span className="sr-only">: </span>
      <span className="mt-1 block text-h3 text-balance text-ink">{title}</span>
    </h2>
  );
}
