import type { ReactNode } from "react";
import { CheckIcon } from "@/components/lesson/icons";

/**
 * Small controls for lesson pictures that set up a made-up moment: a labelled
 * row of pick-one buttons (with a hint under each) and an on/off switch.
 * Both are real buttons with aria-pressed, so keyboards and screen readers
 * can use them.
 */
export function Choice<T extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: { id: T; text: string; hint: string }[];
  onPick: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-1">
      <span className="text-sm font-bold text-ink-muted">{label}</span>
      <div className={`grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === value}
            onClick={() => onPick(o.id)}
            className={`flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-control px-2 py-1 text-center leading-tight transition-[background-color,transform] duration-150 active:translate-y-0.5 ${
              o.id === value ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink hover:bg-raised"
            }`}
          >
            <span className="text-base font-bold">{o.text}</span>
            <span className="text-xs text-ink-muted">{o.hint}</span>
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
      className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-base font-bold transition-[background-color,transform] duration-150 active:translate-y-0.5 ${
        on ? "bg-raised text-ink ring-2 ring-accent" : "bg-sunken text-ink-muted hover:bg-raised"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-5 shrink-0 items-center justify-center rounded-sm text-xs ${on ? "bg-accent text-on-accent" : "ring-2 ring-line-strong"}`}
      >
        {on && <CheckIcon size={14} />}
      </span>
      {children}
    </button>
  );
}
