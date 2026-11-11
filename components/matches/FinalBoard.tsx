import Image from "next/image";
import { StarIcon } from "@/components/lesson/icons";
import type { BoardItemView, BoardUnitView } from "@/lib/matches/detail-view";

/**
 * The player's final team: one tile per unit with its picture from Riot's
 * Data Dragon, name, star level, cost and items. Pictures only identify
 * things; every name is also written out, so the pictures carry empty alt text.
 */
export function FinalBoard({ units }: { units: BoardUnitView[] }) {
  return (
    <ul className="grid list-none grid-cols-1 gap-3 p-0 min-[400px]:grid-cols-2 sm:grid-cols-3">
      {units.map((unit, i) => (
        <li
          key={`${unit.characterId}-${i}`}
          className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
        >
          <div className="relative aspect-[2/1] bg-sunken">
            {unit.imageUrl ? (
              <Image
                src={unit.imageUrl}
                alt=""
                fill
                sizes="(min-width: 640px) 220px, (min-width: 400px) 50vw, 100vw"
                className="object-cover"
              />
            ) : (
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-3xl text-ink-muted">
                {unit.name.charAt(0)}
              </span>
            )}
          </div>
          <div className="px-4 pt-3 pb-4">
            <h3 className="text-lg leading-tight">{unit.name}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
              <span aria-hidden="true" className="flex text-ink">
                {Array.from({ length: unit.stars }, (_, s) => (
                  <StarIcon key={s} size={14} />
                ))}
              </span>
              <span>
                {unit.stars} star{unit.stars === 1 ? "" : "s"}
                {unit.cost > 0 && ` · ${unit.cost} gold`}
              </span>
            </p>
            {unit.items.length > 0 ? (
              <ul className="mt-3 list-none space-y-1.5 p-0">
                {unit.items.map((item, j) => (
                  <ItemLine key={`${item.id}-${j}`} item={item} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-muted">No items</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ItemLine({ item }: { item: BoardItemView }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {item.imageUrl ? (
        <Image src={item.imageUrl} alt="" width={24} height={24} className="size-6 shrink-0 rounded-md" />
      ) : (
        <span aria-hidden="true" className="size-6 shrink-0 rounded-md bg-sunken" />
      )}
      <span className="min-w-0">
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
