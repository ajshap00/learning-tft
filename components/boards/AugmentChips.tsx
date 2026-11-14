import { AugmentCard, AugmentIcon } from "@/components/game/AugmentCard";
import type { SetAugment } from "@/lib/sets/lookup";

/**
 * "Good augments": every example augment as one tile in a grid that uses the
 * width (two across on phones, up to five across in the wide details panel),
 * each its icon (ringed in its tier's colour) and name, all the same size;
 * hover, a tap or keyboard focus opens its card. The list is unranked (the
 * data carries no recommended or situational split), so every tile looks the
 * same.
 */
export function AugmentChips({ augments, labelId }: { augments: SetAugment[]; labelId: string }) {
  if (augments.length === 0) return null;
  return (
    <ul aria-labelledby={labelId} className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2 p-0">
      {augments.map((augment) => (
        <li key={augment.id} className="flex min-w-0">
          <AugmentCard augment={augment} className="flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-control bg-sunken py-1.5 pr-3 pl-2 text-sm leading-tight font-bold">
            <AugmentIcon augment={augment} size={32} />
            <span className="min-w-0">{augment.name}</span>
          </AugmentCard>
        </li>
      ))}
    </ul>
  );
}
