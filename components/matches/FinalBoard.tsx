import Image from "next/image";
import { CoinIcon, StarIcon } from "@/components/lesson/icons";
import type { BoardItemView, BoardUnitView } from "@/lib/matches/detail-view";

/** Cost colour strip, from tokens in globals.css. Always paired with the number. */
const COST_STRIP: Record<number, string> = {
  1: "bg-cost-1",
  2: "bg-cost-2",
  3: "bg-cost-3",
  4: "bg-cost-4",
  5: "bg-cost-5",
};

/**
 * The player's final team as a lineup of cards. Each card shows the unit's
 * wide picture from Riot's Data Dragon with its stars as icons, a gold chip
 * with its cost, a colour strip for the cost, a name plate and its items.
 * Pictures only identify things; names are written and stars and cost are
 * said to screen readers, so pictures carry empty alt text.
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

            {/* Stars, top left: icons only on screen, words for screen readers. */}
            <span className="absolute top-2 left-2 flex gap-0.5 rounded-full bg-paper/85 px-2 py-1 text-accent">
              {Array.from({ length: unit.stars }, (_, s) => (
                <StarIcon key={s} size={16} />
              ))}
              <span className="sr-only">{unit.stars} star</span>
            </span>

            {/* Cost, top right: a coin and the number. */}
            {unit.cost > 0 && (
              <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-paper/85 py-1 pr-2.5 pl-1.5 font-display text-sm text-ink">
                <CoinIcon size={16} />
                {unit.cost}
                <span className="sr-only"> gold cost</span>
              </span>
            )}

            {/* Name plate: a dark fade so the name reads on any picture. */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper/80 to-transparent px-3 pt-8 pb-2">
              <h3 className="text-lg leading-tight text-ink">{unit.name}</h3>
            </div>
          </div>
          <span aria-hidden="true" className={`h-1 w-full ${COST_STRIP[unit.cost] ?? "bg-line"}`} />

          <div className="flex flex-1 flex-col px-3 pt-2.5 pb-3">
            {unit.items.length > 0 ? (
              <ul className="list-none space-y-1.5 p-0">
                {unit.items.map((item, j) => (
                  <ItemLine key={`${item.id}-${j}`} item={item} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No items</p>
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
