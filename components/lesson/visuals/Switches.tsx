import type { ReactNode } from "react";
import { CheckIcon } from "@/components/lesson/icons";

/** The look every pick-one and on/off button in a lesson picture shares. */
const PICK_BASE =
  "min-h-12 cursor-pointer rounded-control transition-[background-color,box-shadow,translate] duration-fast ease-snap active:translate-y-0.5 motion-reduce:transition-none";
const PICK_ON = "bg-raised text-ink ring-2 ring-accent";
const PICK_OFF = "bg-sunken text-ink hover:bg-raised";

const PICK_MARKED = {
  good: "bg-correct-tint text-ink ring-2 ring-correct",
  poor: "bg-retry-tint text-ink ring-2 ring-retry",
} as const;

/**
 * Classes for a lesson-picture button that is picked or not, for the few
 * pickers with their own layout. `mark` shows a picked answer as a good fit
 * or worth another go (the caption says which in words).
 */
export function pickLook(on: boolean, mark?: keyof typeof PICK_MARKED) {
  return `${PICK_BASE} ${on ? (mark ? PICK_MARKED[mark] : PICK_ON) : PICK_OFF}`;
}

const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 min-[440px]:grid-cols-4",
  5: "grid-cols-5",
};

/**
 * Small controls for lesson pictures that set up a made-up moment: a row of
 * pick-one buttons (optionally with a hint under each, and a visible label
 * above) and an on/off switch. Both are real buttons with aria-pressed, so
 * keyboards and screen readers can use them. Every picture uses these, so
 * the same choice looks and moves the same everywhere.
 */
export function Choice<T extends string | number>({
  label,
  showLabel = true,
  value,
  options,
  onPick,
  stack = false,
}: {
  label: string;
  /** Show the label above the buttons; otherwise it is only spoken. */
  showLabel?: boolean;
  value: T | null;
  options: { id: T; text: ReactNode; hint?: ReactNode }[];
  onPick: (id: T) => void;
  /** One button per row on phones, for long labels. */
  stack?: boolean;
}) {
  const cols = stack ? "grid-cols-1 min-[440px]:grid-cols-2" : (COLUMNS[options.length] ?? "grid-cols-3");
  return (
    <div role="group" aria-label={label} className="grid w-full gap-1.5">
      {showLabel && <span className="text-small font-bold text-ink-muted">{label}</span>}
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            aria-pressed={o.id === value}
            onClick={() => onPick(o.id)}
            className={`flex flex-col items-center justify-center py-1.5 text-center leading-tight ${options.length >= 5 ? "px-1" : "px-2"} ${pickLook(o.id === value)}`}
          >
            <span className={`font-bold ${options.length >= 5 ? "text-small whitespace-nowrap" : "text-body"}`}>{o.text}</span>
            {o.hint && <span className="mt-0.5 text-xs text-ink-muted">{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ on, onFlip, children }: { on: boolean; onFlip: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onFlip}
      className={`flex items-center gap-2.5 px-3 py-2 text-left text-body leading-tight font-bold ${PICK_BASE} ${
        on ? PICK_ON : "bg-sunken text-ink-muted hover:bg-raised hover:text-ink"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-5 shrink-0 items-center justify-center rounded-sm transition-colors duration-fast ${on ? "bg-accent text-on-accent" : "ring-2 ring-line-strong"}`}
      >
        {on && <CheckIcon size={14} />}
      </span>
      {children}
    </button>
  );
}
