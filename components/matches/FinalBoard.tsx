import Image from "next/image";
import { StarIcon } from "@/components/lesson/icons";
import type { BoardItemView, BoardUnitView } from "@/lib/matches/detail-view";

/**
 * The player's final team as a lineup of cards. Each card shows the unit's
 * wide picture from Riot's Data Dragon at a size it renders crisply, with a
 * name plate, stars, cost and items. Pictures only identify things; every
 * name is also written, so pictures carry empty alt text.
 */
export function FinalBoard({ units }: { units: BoardUnitView[] }) {
  return (
    <ul className="grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {units.map((unit, i) => (
        <li
          key={`${unit.characterId}-${i}`}
          className="animate-rise flex flex-col overflow-hidden rounded-card bg-surface shadow-card"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <div className="relative aspect-[2/1] bg-sunken">
            {unit.imageUrl ? (
              <Image
                src={unit.imageUrl}
                alt=""
                fill
                quality={90}
                sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
                className="object-cover"
              />
            ) : (
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-3xl text-ink-muted">
                {unit.name.charAt(0)}
              </span>
            )}
            {/* Name plate: a dark fade so the name reads on any picture. */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper/80 to-transparent px-3 pt-8 pb-2">
              <h3 className="text-lg leading-tight text-ink">{unit.name}</h3>
            </div>
          </div>
          <div className="flex flex-1 flex-col px-3 pt-2 pb-3">
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
              <span aria-hidden="true" className="flex text-accent">
                {Array.from({ length: unit.stars }, (_, s) => (
                  <StarIcon key={s} size={15} />
                ))}
              </span>
              <span>
                {unit.stars} star{unit.stars === 1 ? "" : "s"}
                {unit.cost > 0 && ` · costs ${unit.cost}`}
              </span>
            </p>
            {unit.items.length > 0 ? (
              <ul className="mt-2 list-none space-y-1.5 p-0">
                {unit.items.map((item, j) => (
                  <ItemLine key={`${item.id}-${j}`} item={item} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">No items</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ItemLine({ item }: { item: BoardItemView }) {
  return (
    <li className="flex items-center gap-2 text-sm leading-tight">
      {item.imageUrl ? (
        <Image src={item.imageUrl} alt="" width={28} height={28} quality={90} className="size-7 shrink-0 rounded-md" />
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0 rounded-md bg-sunken" />
      )}
      <span className="min-w-0">
        {item.name}
        {item.isComponent && (
          <span className="ml-1.5 inline-block whitespace-nowrap rounded-full bg-retry-tint px-1.5 py-px text-xs font-bold text-retry">
            unbuilt part
          </span>
        )}
      </span>
    </li>
  );
}
