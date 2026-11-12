import Image from "next/image";
import { CoinIcon } from "@/components/lesson/icons";
import type { DemoTrait, DemoUnit } from "@/lib/sets/demo-screen";

/**
 * What the game tells you when you point at a unit: name, cost, how it
 * fights, its traits and its ability. Ability text comes from the game's own
 * files with the numbers left out (they change with star level and are not in
 * the files).
 */
export function UnitInfo({ unit }: { unit: DemoUnit }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-lg leading-tight font-extrabold">{unit.name}</p>
        <p className="flex shrink-0 items-center gap-2">
          <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-bold text-ink-muted">
            {unit.ranged ? "Ranged" : "Melee"}
          </span>
          <span className="flex items-center gap-1 font-display text-accent">
            <CoinIcon size={14} />
            {unit.cost}
            <span className="sr-only"> gold</span>
          </span>
        </p>
      </div>
      {unit.traits.length > 0 && (
        <ul className="m-0 mt-2 list-none space-y-0.5 p-0 font-bold">
          {unit.traits.map((trait) => (
            <li key={trait}>{trait}</li>
          ))}
        </ul>
      )}
      {unit.ability && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-extrabold">{unit.ability.name}</span>
            {unit.mana !== null && unit.mana > 0 && (
              <span className="shrink-0 text-xs font-bold text-sky">{unit.mana} mana</span>
            )}
          </p>
          {unit.ability.text.split("\n").map((line) => (
            <p key={line} className="mt-1.5 text-ink-muted">
              {line}
            </p>
          ))}
          <p className="mt-2 text-xs text-ink-muted">Exact numbers are shown in the game.</p>
        </div>
      )}
    </div>
  );
}

/** What the game tells you when you point at a trait: what it does, each step, and its units. */
export function TraitInfo({ trait }: { trait: DemoTrait }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-lg leading-tight font-extrabold">{trait.name}</p>
        <p className="shrink-0 text-xs font-bold text-ink-muted tabular">
          {trait.count}
          {trait.nextAt ? ` of ${trait.nextAt}` : ""} on your board
        </p>
      </div>
      {trait.summary && <p className="mt-2 text-ink-muted">{trait.summary}</p>}
      {trait.steps.length > 0 && (
        <ul className="m-0 mt-2 list-none space-y-1 p-0">
          {trait.steps.map((step, i) => {
            const reached = trait.count >= step.units;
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
      {trait.members.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 border-t border-line p-0 pt-3">
          {trait.members.map((member) => (
            <li
              key={member.name}
              className={`flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 text-xs font-bold ${
                member.onBoard ? "bg-accent text-on-accent" : "bg-surface text-ink-muted"
              }`}
            >
              {member.iconUrl ? (
                <Image src={member.iconUrl} alt="" width={20} height={20} className="size-5 rounded-full" />
              ) : (
                <span className="size-5 rounded-full bg-sunken" />
              )}
              {member.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
