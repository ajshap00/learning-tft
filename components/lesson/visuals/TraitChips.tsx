import Image from "next/image";

type ChipTrait = { id: string; name: string; count: number; iconUrl?: string | null };

/**
 * "Traits it switches on" under a board picture: a small heading and one
 * chip per trait with its icon, name and unit count.
 */
export function TraitChips({ heading, traits }: { heading: string; traits: ChipTrait[] }) {
  return (
    <>
      <h3 className="mt-4 text-sm font-bold text-ink-muted">{heading}</h3>
      <ul className="mt-2 flex list-none flex-wrap gap-1.5 p-0">
        {traits.map((t) => (
          <li key={t.id} className="inline-flex min-h-9 animate-pop items-center gap-2 rounded-full bg-sunken py-1 pr-3 pl-2 text-sm">
            {t.iconUrl && <Image src={t.iconUrl} alt="" width={18} height={18} className="size-[18px]" />}
            <span className="font-bold">{t.name}</span>
            <span className="text-ink-muted tabular">
              {t.count}
              <span className="sr-only"> units</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
