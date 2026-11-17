import type { CSSProperties, ReactNode } from "react";
import { CheckIcon } from "@/components/lesson/icons";
import type { LevelProgress } from "@/lib/lessons/hub";
import { lookOf } from "./looks";

// The parts the hub pages share (the lessons hub, lesson/LessonIndexBoard, and
// the quizzes hub, quiz/QuizHub): the next-up panel, the progress bar and a
// level's meter, a lane's ground and its heading. Presentational only: each page works out its own
// progress and passes it in.

/** A lane's texture with a soft wash of its accent from above, fading out downwards. Decorative and kept faint (toned down 2026-11-15), so it never competes with the text. */
export function LaneGround({
  t,
  strong,
  className = "",
  fade = "to bottom, black 35%, transparent",
}: {
  t: number;
  strong: boolean;
  className?: string;
  /** Where the ground fades out (a linear-gradient direction and stops). */
  fade?: string;
}) {
  const look = lookOf(t);
  const style = {
    "--c": look.color,
    background: `radial-gradient(70% 90% at 20% 0%, color-mix(in srgb, var(--c) ${strong ? 12 : 6}%, transparent), transparent 70%), ${look.texture}`,
    opacity: strong ? 0.4 : 0.12,
    maskImage: `linear-gradient(${fade})`,
  } as CSSProperties;
  return <span aria-hidden="true" className={`pointer-events-none absolute ${className}`} style={style} />;
}

/**
 * The next thing to open, big: an icon tile, an optional small label over a
 * title and a line, then the actions (the page's one yellow button) and a
 * short "where this sits" line.
 * Lit on its lane's ground; hidden until stored progress has loaded.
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
  /** The lane whose ground it sits on; none for a panel that belongs to no lane. */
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
      <span aria-hidden="true" className={`inline-flex size-16 items-center justify-center rounded-card shadow-card sm:size-24 ${iconClass}`}>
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
      className={`relative isolate flex flex-col justify-center overflow-hidden rounded-card bg-raised p-5 shadow-lift sm:p-7 ${ready ? "animate-rise" : "opacity-0"}`}
    >
      {ground !== undefined && <LaneGround t={ground} strong className="inset-0 -z-10" fade="135deg, black, transparent 28%" />}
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

/**
 * A thin progress bar: a recessed track and a fill grown from the left with
 * the `scale` property (never width), so it moves smoothly when progress
 * changes and is instant under reduced motion. It stays empty until `ready`,
 * so stored progress grows in rather than flashing. Decorative: the count
 * beside it carries the meaning.
 */
export function ProgressBar({ share, fill, ready = true, className = "" }: { share: number; fill: string; ready?: boolean; className?: string }) {
  const scale = ready ? Math.max(0, Math.min(1, share)) : 0;
  return (
    <span aria-hidden="true" className={`relative block h-1.5 overflow-hidden rounded-full bg-sunken ring-1 ring-line ${className}`}>
      <span className={`absolute inset-0 origin-left rounded-full transition-[scale] duration-slow ease-snap ${fill}`} style={{ scale: `${scale} 1` }} />
    </span>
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
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 ${className}`}>
      <ProgressBar share={total > 0 ? done / total : 0} fill={look.bg} ready={ready} className="w-20 shrink-0 sm:w-32" />
      {/* Never broken mid-phrase: where the column is narrow the count drops under the bar instead. */}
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
 * A lane's heading: its number tile (neutral, the number in Bungee) with the route on to the next lane
 * beside it, then the level as a small dot and its name in its colour at body size, then the lane's
 * title. The route starts from the fixed-width tile, so every lane's rule is the same length
 * (2026-11-16, visual audit: level colours only as a dot and the name, never a large heading).
 */
export function LaneTitle({ id, t, level, title, last, className }: { id: string; t: number; level: string; title: string; last: boolean; className?: string }) {
  const look = lookOf(t);
  return (
    <h2 id={id} className={className}>
      <span className="flex items-center gap-3">
        <span aria-hidden="true" className="inline-flex size-12 shrink-0 items-center justify-center rounded-control bg-raised font-display text-2xl text-ink shadow-card">
          {t + 1}
        </span>
        {/* The route on to the next lane, across the gap between lanes. */}
        {!last && <span aria-hidden="true" className="hidden h-0.5 min-w-6 flex-1 rounded-full bg-line-strong/60 lg:-mr-8 lg:block xl:-mr-10" />}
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
