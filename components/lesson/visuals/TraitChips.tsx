import { TraitBadge } from "@/components/game/TraitBadge";
import type { StarterTrait } from "@/lib/lessons/starter-boards";

/**
 * "Traits it switches on" under a board picture: a small heading and one
 * chip per trait with its badge in the tier colour, the unit count, the name
 * and its steps, in the game's order (brightest first).
 */
export function TraitChips({ heading, traits }: { heading: string; traits: StarterTrait[] }) {
  return (
    <>
      <h3 className="mt-4 text-small font-bold text-ink-muted">{heading}</h3>
      <ul className="mt-2 flex list-none flex-wrap gap-1.5 p-0">
        {traits.map((t) => (
          <li key={t.id} className="inline-flex min-h-9 animate-pop items-center rounded-full bg-sunken py-1 pr-3 pl-1.5 text-small">
            <TraitBadge id={t.id} name={t.name} iconUrl={t.iconUrl} tier={t.tier} count={t.count} breakpoints={t.breakpoints} tiers={t.tiers} steps size={22} />
          </li>
        ))}
      </ul>
    </>
  );
}
