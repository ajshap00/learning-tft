import Image from "next/image";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { ItemIcon } from "@/components/game/ItemIcon";
import { CoinIcon, StarIcon } from "@/components/lesson/icons";
import type { BoardUnit } from "@/lib/matches/detail-view";
import type { ItemView } from "@/lib/sets/catalog";
import { DotList } from "@/components/ui/DotList";

/**
 * The player's final team as a lineup of cards. Each card shows the unit's
 * wide picture from Riot's Data Dragon with its stars as icons, a gold chip
 * with its cost, a name plate and its items. No per-cost colours: the game's
 * own rarity colours would make this look like the game client.
 * Pictures only identify things; names are written and stars and cost are
 * said to screen readers, so pictures carry empty alt text. Unit and item
 * data come from the set's catalogue; pointing at the picture shows the
 * unit's card and pointing at an item shows the item's card, as on the
 * cheat sheet.
 */
export function FinalBoard({ units }: { units: BoardUnit[] }) {
  return (
    <ul className="grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {units.map(({ unit, stars, items }, i) => (
        <li
          key={`${unit.id}-${i}`}
          className="animate-rise flex flex-col overflow-hidden rounded-card bg-surface shadow-card"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <HoverCard card={<UnitInfo unit={unit} />} className="relative aspect-[2/1] bg-sunken">
            {unit.splashUrl ? (
              <Image
                src={unit.splashUrl}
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
              {Array.from({ length: stars }, (_, s) => (
                <StarIcon key={s} size={16} />
              ))}
              <span className="sr-only">{stars} star</span>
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
          </HoverCard>

          <div className="flex flex-1 flex-col px-3 pt-2.5 pb-3">
            {unit.traits.length > 0 && (
              <p className="mb-2 text-sm leading-snug text-ink-muted">
                <span className="sr-only">Traits: </span>
                <DotList items={unit.traits.map((t) => t.name)} />
              </p>
            )}
            {items.length > 0 ? (
              <ul className="list-none space-y-1.5 p-0">
                {items.map((item, j) => (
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

function ItemLine({ item }: { item: ItemView }) {
  return (
    <li className="flex items-center gap-2 text-sm leading-tight">
      <ItemIcon item={item} size={28} />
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
