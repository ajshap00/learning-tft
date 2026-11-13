import { HelmetIcon } from "./icons";

/**
 * The big faint mark at the top of your half of the board: a helmet and
 * "units fielded / units allowed" (the allowed number is your level).
 * `spoken` adds the words for the practice round, where it updates live.
 * `compact` draws it smaller (the game screen picture, where it sits over
 * the board's top edge).
 */
export function TeamSizeMark({
  fielded,
  allowed,
  spoken = false,
  compact = false,
}: {
  fielded: number;
  allowed: number;
  spoken?: boolean;
  compact?: boolean;
}) {
  const full = fielded >= allowed;
  return (
    <span
      className={`pointer-events-none flex items-center justify-center gap-2 font-display leading-none text-ink/15 select-none ${compact ? "text-4xl" : "text-5xl"}`}
    >
      <HelmetIcon size={compact ? 32 : 44} />
      <span aria-hidden="true" className={`tabular ${full ? "" : "text-ink/25"}`}>
        {fielded}/{allowed}
      </span>
      {spoken && (
        <span className="sr-only">
          {fielded} of {allowed} units on the board
        </span>
      )}
    </span>
  );
}
