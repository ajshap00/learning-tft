import type { ReactNode } from "react";

/**
 * A fold that opens and closes smoothly (the `motion-collapse` pattern in globals.css): the height animates
 * without measuring, a toggle mid-way reverses from where it is, and the content fades a little. Closed, it
 * takes no room, is inert (focus can never land inside, even while it closes) and is hidden from assistive
 * tech. Instant under reduced motion. Pair it with a button carrying `aria-expanded` and `aria-controls={id}`.
 *
 * `className` goes on the box around the children, so padding and margins belong there (spacing outside
 * the fold would stay when it is shut). `openFrom` makes it a fold on narrow screens only (always open from
 * `sm` or `lg` up; it is then not inert while closing, and hidden once shut). `instant` skips the animation for
 * a change the page makes itself before scrolling inside (a search result, a #link).
 */
export function Collapse({
  open,
  id,
  className,
  openFrom,
  instant = false,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  openFrom?: "sm" | "lg";
  instant?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      data-state={open ? "open" : "closed"}
      data-open-from={openFrom}
      data-motion={instant ? "instant" : undefined}
      inert={!open && !openFrom}
      className="motion-collapse"
    >
      <div>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
