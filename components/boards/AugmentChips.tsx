import { AugmentCard, AugmentIcon } from "@/components/game/AugmentCard";
import type { SetAugment } from "@/lib/sets/lookup";

/** Chips shown on phones before the rest fold into "+N". */
const PHONE_LIMIT = 4;

/**
 * "Good augments": a compact row of example augments under a board picture,
 * each its icon (ringed in its tier's colour) and name; hover, a tap or
 * keyboard focus opens its card. On phones the first four show and the rest
 * fold into "+N".
 */
export function AugmentChips({ augments, labelId }: { augments: SetAugment[]; labelId: string }) {
  if (augments.length === 0) return null;
  const hidden = augments.length - PHONE_LIMIT;
  return (
    <ul aria-labelledby={labelId} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {augments.map((augment, i) => (
        <li key={augment.id} className={i >= PHONE_LIMIT ? "hidden sm:flex" : "flex"}>
          <AugmentCard augment={augment} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-sunken py-1 pr-3 pl-1 text-sm font-bold">
            <AugmentIcon augment={augment} size={26} />
            <span className="min-w-0">{augment.name}</span>
          </AugmentCard>
        </li>
      ))}
      {hidden > 0 && (
        <li className="flex sm:hidden" aria-hidden="true">
          <span className="inline-flex min-h-9 items-center rounded-full bg-sunken px-3 text-sm font-bold text-ink-muted">+{hidden}</span>
        </li>
      )}
    </ul>
  );
}
