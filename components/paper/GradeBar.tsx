import type { GradeLetter } from "@/lib/rating/types";
import { LETTER_FILL, UNGRADED_FILL } from "./grades";

/**
 * The one compact progress bar on the school sheets: a thin sunken track with
 * a hairline edge, filled to `value` (0 to 100) in the grade's own colour
 * (LETTER_FILL), or in `fill` (a full `bg-…` class, such as a lesson level's
 * colour), or a neutral fill while there is no letter yet. It fills once from the
 * left (`animate-fill`, still under reduced motion), after `--d` when the
 * parent row sets it. Decoration: say the number in words beside it.
 */
export function GradeBar({
  value,
  letter = null,
  fill,
  className = "",
}: {
  /** 0 to 100, or null for an empty track. */
  value: number | null;
  letter?: GradeLetter | null;
  /** A fill class that wins over the letter's colour. */
  fill?: string;
  className?: string;
}) {
  const width = value === null ? null : Math.max(0, Math.min(100, value));
  const colour = fill ?? (letter ? LETTER_FILL[letter] : UNGRADED_FILL);
  return (
    <span aria-hidden="true" className={`block h-2 overflow-hidden rounded-full bg-sunken ring-1 ring-line ${className}`}>
      {width !== null && width > 0 && (
        <span
          className={`block h-full origin-left animate-fill rounded-full ${colour} [animation-delay:calc(var(--d,0ms)_+_var(--dur-base))]`}
          style={{ width: `${Math.max(width, 4)}%` }}
        />
      )}
    </span>
  );
}
