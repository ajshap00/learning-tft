import Image from "next/image";
import { HoverCard } from "@/components/game/HoverCard";
import type { SetAugment } from "@/lib/sets/lookup";

/** Thin ring in the tier's colour (the game's silver, gold and prismatic), none when the tier is unknown. */
const TIER_RING: Record<NonNullable<SetAugment["tier"]>, string> = {
  silver: "ring-game-tier-silver",
  gold: "ring-game-tier-gold",
  prismatic: "ring-game-tier-prism-deep",
};
const TIER_WORD: Record<NonNullable<SetAugment["tier"]>, string> = { silver: "Silver", gold: "Gold", prismatic: "Prismatic" };
/** Chips shown on phones before the rest fold into "+N". */
const PHONE_LIMIT = 4;

/** The augment's card, in the same structure as the unit, trait and item cards: a header band, then a block of text. */
function AugmentInfo({ augment }: { augment: SetAugment }) {
  return (
    <div>
      <div className="-mx-4 -mt-4 flex items-center gap-3 rounded-t-card border-b border-line bg-sunken px-4 py-3">
        <AugmentIcon augment={augment} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-extrabold text-balance">{augment.name}</p>
          <p className="mt-0.5 text-xs font-bold text-ink-muted">{augment.tier ? `${TIER_WORD[augment.tier]} augment` : "Augment"}</p>
        </div>
      </div>
      {augment.description && (
        <section className="mt-3 border-t border-line pt-3 first:mt-0 first:border-t-0 first:pt-0">
          <h4 className="m-0 mb-1.5 text-xs font-bold tracking-wide text-ink-muted uppercase">What it does</h4>
          <p className="m-0 text-sm leading-snug">{augment.description}</p>
        </section>
      )}
    </div>
  );
}

function AugmentIcon({ augment, size }: { augment: SetAugment; size: number }) {
  const ring = augment.tier ? `ring-2 ${TIER_RING[augment.tier]}` : "";
  return augment.imageUrl ? (
    <Image src={augment.imageUrl} alt="" width={size} height={size} quality={90} className={`shrink-0 rounded-full bg-game-deep ${ring}`} style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className={`block shrink-0 rounded-full bg-game-deep ${ring}`} style={{ width: size, height: size }} />
  );
}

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
          <HoverCard
            as="span"
            focusable
            label={`${augment.name}${augment.tier ? `, ${augment.tier} augment` : ""}`}
            card={<AugmentInfo augment={augment} />}
            className="inline-flex min-h-9 items-center gap-2 rounded-full bg-sunken py-1 pr-3 pl-1 text-sm font-bold"
          >
            <AugmentIcon augment={augment} size={26} />
            <span className="min-w-0">{augment.name}</span>
          </HoverCard>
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
