import Image from "next/image";
import { StarIcon } from "@/components/lesson/icons";
import type { BoardItemView, BoardUnitView } from "@/lib/matches/detail-view";

/**
 * The player's final team as quiet rows: a small square crop of the unit's
 * picture from Riot's Data Dragon, its name, star level, cost and items.
 * Pictures only identify things; every name is written out, so they carry
 * empty alt text.
 */
export function FinalBoard({ units }: { units: BoardUnitView[] }) {
  return (
    <ul className="list-none divide-y divide-line overflow-hidden rounded-card border border-line bg-surface p-0 shadow-card">
      {units.map((unit, i) => (
        <li key={`${unit.characterId}-${i}`} className="flex gap-4 px-4 py-4 sm:px-6">
          <div className="relative size-14 shrink-0 overflow-hidden rounded-control bg-sunken">
            {unit.imageUrl ? (
              <Image src={unit.imageUrl} alt="" fill sizes="56px" className="object-cover" />
            ) : (
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-2xl text-ink-muted">
                {unit.name.charAt(0)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-sans text-base font-bold">{unit.name}</h3>
            <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-ink-muted">
              <span aria-hidden="true" className="flex text-ink">
                {Array.from({ length: unit.stars }, (_, s) => (
                  <StarIcon key={s} size={14} />
                ))}
              </span>
              <span>
                {unit.stars} star{unit.stars === 1 ? "" : "s"}
                {unit.cost > 0 && ` · costs ${unit.cost}`}
              </span>
            </p>
            {unit.items.length > 0 ? (
              <ul className="mt-2 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0">
                {unit.items.map((item, j) => (
                  <ItemChip key={`${item.id}-${j}`} item={item} />
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">No items</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ItemChip({ item }: { item: BoardItemView }) {
  return (
    <li className="flex items-center gap-1.5 text-sm">
      {item.imageUrl ? (
        <Image src={item.imageUrl} alt="" width={24} height={24} className="size-6 shrink-0 rounded-md" />
      ) : (
        <span aria-hidden="true" className="size-6 shrink-0 rounded-md bg-sunken" />
      )}
      <span>
        {item.name}
        {item.isComponent && (
          <span className="ml-1.5 inline-block whitespace-nowrap rounded-full border border-line-strong bg-sunken px-1.5 py-px text-xs font-bold text-ink-muted">
            unbuilt part
          </span>
        )}
      </span>
    </li>
  );
}
