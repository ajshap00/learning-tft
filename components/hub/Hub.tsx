import type { CSSProperties, ReactNode } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { lookOf, rowNumber, type LaneLook } from "./looks";

// The parts the hub pages share (the lessons hub, lesson/LessonIndexBoard, and
// the quizzes hub, quiz/QuizHub): the next-up panel, the meter, a lane with its
// header on its own ground, and the rows on a lane's rail. Presentational only:
// each page works out its own progress and passes it in.

/** A lane's texture with a soft wash of its accent from above, fading out downwards. Decorative. */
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
    background: `radial-gradient(70% 90% at 20% 0%, color-mix(in srgb, var(--c) ${strong ? 16 : 9}%, transparent), transparent 70%), ${look.texture}`,
    opacity: strong ? 0.75 : 0.22,
    maskImage: `linear-gradient(${fade})`,
  } as CSSProperties;
  return <span aria-hidden="true" className={`pointer-events-none absolute ${className}`} style={style} />;
}

/**
 * The next thing to open, big: an icon tile, a title and a line, then the
 * actions (the page's one yellow button) and a short "where this sits" line.
 * Lit on its lane's ground; hidden until stored progress has loaded.
 */
export function NextPanel({
  ready,
  ground,
  srTitle,
  icon,
  iconClass,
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
        <p className="text-2xl leading-tight font-extrabold text-balance sm:text-3xl">{title}</p>
        <p className="mt-1.5 text-base leading-snug text-ink-muted sm:text-lg">{subtitle}</p>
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

/** One meter row: a lane (or another section of the page) that the row jumps to. */
export type MeterRow = {
  id: string;
  href: string;
  label: string;
  /** "3 of 9 done", or <MeterDone /> once the lane is finished. */
  status: ReactNode;
  /** The lane's position (its number and colour). */
  t: number;
  /** Shown instead of the lane number (a row that is not a lane). */
  mark?: ReactNode;
  /** One pip per item in the lane, in order; a row without pips adds none to the strip. */
  pips?: { id: string; lit: boolean; next: boolean }[];
};

/** A finished lane's status in the meter: a check and a word. */
export function MeterDone({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold text-correct">
      <CheckIcon size={14} /> {children}
    </span>
  );
}

/**
 * Every item as one pip, in runs by lane: lit in the lane colour when done,
 * outlined in cream when it is next. They light in order once progress loads
 * (`lit` and `next` come in already false until then). Decorative.
 */
export function MeterPips({ rows, className = "" }: { rows: Pick<MeterRow, "id" | "t" | "pips">[]; className?: string }) {
  let order = 0;
  return (
      <div aria-hidden="true" className={`flex gap-2 ${className}`}>
        {rows.map((row) => {
          if (!row.pips) return null;
          const look = lookOf(row.t);
          return (
            <span key={row.id} className="flex flex-1 gap-[3px]" style={{ flexGrow: row.pips.length }}>
              {row.pips.map((pip) => {
                const delay = `${order++ * 28}ms`;
                return (
                  <span
                    key={pip.id}
                    className={`h-3.5 flex-1 rounded-[3px] transition-[background-color,scale] duration-300 ease-snap ${
                      pip.lit ? `${look.bg} scale-y-100` : "scale-y-75 bg-sunken"
                    } ${pip.next ? "scale-y-100 ring-2 ring-ink" : ""}`}
                    style={{ transitionDelay: delay }}
                  />
                );
              })}
            </span>
          );
        })}
      </div>
  );
}

/**
 * The big count, every item as one pip in runs by lane (lit in its colour
 * when done, outlined in cream when it is next), and one row per lane that
 * jumps to it. Pips light in order once progress loads (`lit` and `next`
 * come in already false until then); the count waits for it too.
 */
export function HubMeter({ ready, count, label, rows }: { ready: boolean; count: ReactNode; label: ReactNode; rows: MeterRow[] }) {
  return (
    <section aria-labelledby="hub-meter-title" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
      <h2 id="hub-meter-title" className={`flex items-baseline gap-2.5 ${ready ? "" : "opacity-0"}`}>
        <span className="font-display text-4xl leading-none text-ink tabular">{count}</span>{" "}
        <span className="text-lg font-bold text-ink-muted">{label}</span>
      </h2>
      <MeterPips rows={rows} className="mt-4" />
      <ul className="m-0 mt-4 list-none divide-y divide-line p-0">
        {rows.map((row) => {
          const look = lookOf(row.t);
          return (
            <li key={row.id}>
              <a
                href={row.href}
                className="group -mx-2 flex min-h-12 items-center gap-3 rounded-control px-2 text-ink no-underline transition-colors duration-150 hover:bg-raised"
              >
                <span className={`w-5 font-display text-lg ${row.mark ? "text-ink-muted" : look.text}`} aria-hidden="true">
                  {row.mark ?? row.t + 1}
                </span>
                <span className="flex-1 text-base font-bold">{row.label}</span>
                <span className="text-base text-ink-muted tabular">{row.status}</span>
                <span
                  aria-hidden="true"
                  className="text-ink-muted transition-[translate,color] duration-150 ease-snap group-hover:translate-y-0.5 group-hover:text-ink"
                >
                  <ArrowRightIcon size={16} className="rotate-90" />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A lane's heading: its number tile, the level beside it in its accent (under
 * it in a narrow tablet column, a size smaller where lanes are narrow), the
 * route on to the next lane, then the lane's title.
 */
export function LaneTitle({
  id,
  t,
  level,
  title,
  last,
  narrowColumn = true,
  className,
}: {
  id: string;
  t: number;
  level: string;
  title: string;
  last: boolean;
  /** On tablets (`md`) the header is a narrow column beside the rows, so the level goes under its number. */
  narrowColumn?: boolean;
  className?: string;
}) {
  const look = lookOf(t);
  return (
    <h2 id={id} className={className}>
      {/* The level sits beside its number, or under it in a narrow tablet column; a smaller size where lanes are narrow. */}
      <span className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
        <span
          aria-hidden="true"
          className={`inline-flex size-12 shrink-0 items-center justify-center rounded-control font-display text-2xl shadow-card ${look.tint} ${look.text}`}
        >
          {t + 1}
        </span>
        <span className={`font-display leading-none font-normal ${narrowColumn ? "text-3xl md:basis-full md:text-2xl lg:basis-auto" : "text-2xl sm:text-3xl lg:text-2xl"} xl:text-3xl ${look.text}`}>{level}</span>
        {/* The route on to the next lane, across the gap between lanes. */}
        {!last && <span aria-hidden="true" className="hidden h-0.5 min-w-6 flex-1 rounded-full bg-line-strong/60 lg:-mr-8 lg:block" />}
      </span>
      <span className="mt-3 block text-2xl leading-tight font-extrabold text-ink">{title}</span>
    </h2>
  );
}

/**
 * One lane: its heading (number, level, the route on to the next lane, title,
 * description, what to finish first, the count and "You are here") on its own
 * ground, then its rows. The layout classes come from the page.
 */
export function HubLane({
  id,
  t,
  level,
  title,
  description,
  needs,
  count,
  last,
  current,
  className,
  groundClassName,
  children,
}: {
  /** The section's id (the meter's rows jump to it). */
  id: string;
  t: number;
  level: string;
  title: string;
  description: string;
  needs?: string;
  count: ReactNode;
  last: boolean;
  /** The lane where the next item is: its ground is stronger and it says "You are here". */
  current: boolean;
  className: string;
  groundClassName: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={className}>
      <LaneGround t={t} strong={current} className={groundClassName} />
      <header className="pt-1 md:sticky md:top-6 md:self-start lg:static lg:pb-6">
        <LaneTitle id={`${id}-title`} t={t} level={level} title={title} last={last} />
        <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">{description}</p>
        {needs && <p className="mt-3 max-w-prose text-base leading-snug text-ink">{needs}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold text-ink-muted tabular">
          <span>{count}</span>
          {current && <span className="text-ink">· You are here</span>}
        </p>
      </header>
      {children}
    </section>
  );
}

/** The rail from one row down to the next: grey, lit in the lane colour when both are done (fills once progress loads). */
export function RailSegment({ look, joined, delay }: { look: LaneLook; joined: boolean; delay: string }) {
  return (
    <span aria-hidden="true" className="absolute top-[3.75rem] bottom-0 left-[1.875rem] w-0.5 rounded-full bg-line">
      <span
        className={`block h-full origin-top rounded-full ${look.bg} transition-[scale] duration-500 ease-snap ${joined ? "scale-y-100" : "scale-y-0"}`}
        style={{ transitionDelay: delay }}
      />
    </span>
  );
}

/** A rail row's link or button classes: lit (the next item) or quiet with a hover. */
export function railRowClass(look: LaneLook, lit: boolean): string {
  return `group grid min-h-14 grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-3.5 rounded-control p-1.5 pr-3 text-ink no-underline transition-[background-color,translate] duration-150 ease-snap hover:translate-x-0.5 ${
    lit ? `bg-raised shadow-lift ring-2 ${look.ring}` : "hover:bg-surface"
  }`;
}

/** A row's node on the rail: its icon on a tile, filled when lit, tinted with a green check when done, ringed when next. */
export function RailNode({ look, lit, done, next, children }: { look: LaneLook; lit: boolean; done: boolean; next: boolean; children: ReactNode }) {
  return (
    <span className="relative">
      <span
        className={`inline-flex size-12 items-center justify-center rounded-control transition-[background-color,color] duration-300 ${
          lit
            ? `${look.bg} text-on-accent`
            : done
              ? `${look.tint} ${look.text}`
              : `bg-sunken text-ink-muted ring-1 ${next ? `ring-2 ${look.ring}` : "ring-line"} ${look.hoverText}`
        }`}
      >
        {children}
      </span>
      {done && (
        <span className="absolute -right-1.5 -bottom-1.5 inline-flex size-5.5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-paper">
          <CheckIcon size={12} />
        </span>
      )}
    </span>
  );
}

/** A row's words: its number, the done word, the lit row's pill, the title and its line, then anything else the page adds. */
export function RowText({
  i,
  look,
  done,
  doneLabel,
  dim = done,
  pill,
  title,
  subtitle,
  children,
}: {
  i: number;
  look: LaneLook;
  done: boolean;
  doneLabel: string;
  /** Mute the title (a finished lesson); defaults to `done`. */
  dim?: boolean;
  /** The lit row's pill ("Up next"), or nothing. */
  pill?: string;
  title: ReactNode;
  subtitle: ReactNode;
  children?: ReactNode;
}) {
  return (
    <span className="min-w-0 py-1">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={`font-display text-sm leading-none tabular ${done ? "text-ink-muted" : look.text}`}>{rowNumber(i)}</span>
        {done && <span className="text-sm leading-none font-bold text-correct">{doneLabel}</span>}
        {pill && <span className={`rounded-full px-2 py-0.5 text-sm leading-tight font-bold text-on-accent ${look.bg}`}>{pill}</span>}
      </span>
      <span className={`mt-1 block text-lg leading-tight font-extrabold ${dim ? "text-ink-muted" : "text-ink"}`}>{title}</span>
      <span className="mt-0.5 block text-base leading-snug text-ink-muted">{subtitle}</span>
      {children}
    </span>
  );
}
