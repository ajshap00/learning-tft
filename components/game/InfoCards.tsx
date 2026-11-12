import Image from "next/image";
import { CoinIcon } from "@/components/lesson/icons";
import type { ItemRef, ItemView, TraitView, UnitView } from "@/lib/sets/catalog";
import { roleName } from "@/lib/sets/roles";
import { UnitPortrait } from "./UnitPortrait";

/**
 * What the game tells you when you point at a unit: name, cost, how it
 * fights, its role (marked when it is our estimate), its traits and its ability. Ability text comes from the game's own
 * files with the numbers left out (they change with star level and are not in
 * the files). A unit with other forms lists the traits those forms bring.
 */
export function UnitInfo({ unit }: { unit: UnitView }) {
  const own = new Set(unit.traits.map((t) => t.id));
  const formTraits = [
    ...new Map((unit.forms ?? []).flatMap((f) => f.traits).filter((t) => !own.has(t.id)).map((t) => [t.id, t.name])).values(),
  ];
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-lg leading-tight font-extrabold">{unit.name}</p>
        <p className="flex shrink-0 items-center gap-2">
          <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-bold text-ink-muted">
            {unit.ranged ? "Ranged" : "Melee"}
          </span>
          {unit.cost > 0 && (
            <span className="flex items-center gap-1 font-display text-accent">
              <CoinIcon size={14} />
              {unit.cost}
              <span className="sr-only"> gold</span>
            </span>
          )}
        </p>
      </div>
      {unit.role && (
        <p className="mt-1.5 text-xs font-bold text-ink-muted">
          <span className="text-ink">Role: </span>
          {roleName(unit.role)}
          {unit.role.estimated && (
            <span className="font-normal" title="The game files name no role for this unit, so this is our estimate.">
              {" "}
              (our estimate)
            </span>
          )}
        </p>
      )}
      {unit.traits.length > 0 && (
        <ul className="m-0 mt-2 list-none space-y-0.5 p-0 font-bold">
          {unit.traits.map((trait) => (
            <li key={trait.id}>{trait.name}</li>
          ))}
        </ul>
      )}
      {formTraits.length > 0 && (
        <p className="mt-1.5 text-ink-muted">
          <span className="font-bold text-ink">Other forms: </span>
          {formTraits.join(", ")}
        </p>
      )}
      {unit.ability && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-extrabold">{unit.ability.name}</span>
            {unit.mana !== null && unit.mana > 0 && (
              <span className="shrink-0 text-xs font-bold text-sky">{unit.mana} mana</span>
            )}
          </p>
          {unit.ability.text.split("\n").map((line, i) => (
            <p key={i} className="mt-1.5 text-ink-muted">
              {line}
            </p>
          ))}
          <p className="mt-2 text-xs text-ink-muted">Exact numbers are shown in the game.</p>
        </div>
      )}
    </div>
  );
}

/** A unit in a trait's member list: enough to picture and name it. */
export type TraitMember = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl">;

/**
 * What the game tells you when you point at a trait: what it does, each
 * step, and its units. With `count` it says how many you have and brightens
 * the steps reached; `onBoard` marks the members in the picture.
 */
export function TraitInfo({
  trait,
  members,
  count,
  nextAt = null,
  onBoard = [],
}: {
  trait: TraitView;
  members: TraitMember[];
  count?: number;
  nextAt?: number | null;
  onBoard?: string[];
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-lg leading-tight font-extrabold">{trait.name}</p>
        {count !== undefined && (
          <p className="shrink-0 text-xs font-bold text-ink-muted tabular">
            {count}
            {nextAt ? ` of ${nextAt}` : ""} on your board
          </p>
        )}
      </div>
      {trait.summary && <p className="mt-2 text-ink-muted">{trait.summary}</p>}
      {trait.steps.length > 0 && (
        <ul className="m-0 mt-2 list-none space-y-1 p-0">
          {trait.steps.map((step, i) => {
            const reached = count !== undefined && count >= step.units;
            return (
              <li key={`${step.units}-${i}`} className={`flex gap-2 ${reached ? "text-ink" : "text-ink-muted"}`}>
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    reached ? "bg-accent text-on-accent" : "bg-surface"
                  }`}
                >
                  {step.units}
                </span>
                <span>{step.text}</span>
              </li>
            );
          })}
        </ul>
      )}
      {members.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 border-t border-line p-0 pt-3">
          {members.map((member) => {
            const here = onBoard.includes(member.id);
            return (
              <li
                key={member.id}
                className={`flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 text-xs font-bold ${
                  here ? "bg-accent text-on-accent" : "bg-surface text-ink-muted"
                }`}
              >
                <UnitPortrait unit={member} sizes="40px" className="size-5 rounded-full" />
                {member.name}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * What the game tells you when you point at an item: its name and picture,
 * the two parts it is made from (or that it is a part), and what it does in
 * the game's own words. Items the game files leave undescribed say so
 * instead of guessing.
 */
export function ItemInfo({ item }: { item: ItemView }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <ItemPicture item={item} size={40} />
        <p className="text-lg leading-tight font-extrabold">{item.name}</p>
      </div>
      {item.recipe ? (
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-ink-muted">
          <span className="font-bold text-ink">Made from:</span>
          <ItemPicture item={item.recipe[0]} size={20} />
          {item.recipe[0].name}
          <span aria-hidden="true">+</span>
          <span className="sr-only">and</span>
          <ItemPicture item={item.recipe[1]} size={20} />
          {item.recipe[1].name}
        </p>
      ) : (
        item.isComponent && <p className="mt-2.5 font-bold text-retry">An item part</p>
      )}
      {item.description ? (
        <div className="mt-3 border-t border-line pt-3">
          {item.description.split("\n").map((line, i) => (
            <p key={i} className={i > 0 ? "mt-1.5 text-ink-muted" : "text-ink-muted"}>
              {line}
            </p>
          ))}
          {item.descriptionFromStandard && (
            <p className="mt-2 text-xs text-ink-muted">From the standard version of this item.</p>
          )}
        </div>
      ) : (
        <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">What it does is shown in the game.</p>
      )}
    </div>
  );
}

function ItemPicture({ item, size }: { item: ItemRef; size: number }) {
  const box = { width: size, height: size };
  return item.imageUrl ? (
    <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="shrink-0 rounded-md" />
  ) : (
    <span aria-hidden="true" style={box} className="shrink-0 rounded-md bg-sunken" />
  );
}
