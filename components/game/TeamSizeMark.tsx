import { HelmetIcon } from "./icons";

/**
 * The big faint mark at the top of your half of the board: a helmet and
 * "units fielded / units allowed" (the allowed number is your level).
 * `spoken` adds the words for the practice round, where it updates live.
 */
export function TeamSizeMark({ fielded, allowed, spoken = false }: { fielded: number; allowed: number; spoken?: boolean }) {
  const full = fielded >= allowed;
  return (
    <span className="pointer-events-none flex items-center justify-center gap-2 font-display text-5xl leading-none text-ink/15 select-none">
      <HelmetIcon size={44} />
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
