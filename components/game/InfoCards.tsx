import Image from "next/image";
import type { ReactNode } from "react";
import type { ItemRef, ItemView, TraitView, UnitView } from "@/lib/sets/catalog";
import type { AbilitySegment, UnitAbility, UnitStats } from "@/lib/sets/lookup";
import { roleName } from "@/lib/sets/roles";
import { statsByStar } from "@/lib/sets/star-stats";
import { stepTiers, tierAt, TIER_WORD } from "@/lib/sets/tiers";
import { CardClamp } from "./HoverCard";
import { StarMark } from "./StarMark";
import { StepHex, TraitHex } from "./TraitBadge";
import { COST_RING, UnitPortrait } from "./UnitPortrait";

/*
 * The three hover cards (unit, trait, item) read as three calm groups, like
 * a well-made game tooltip: who or what it is (picture, name, one line of
 * facts), the numbers, then what it does, with at most one hairline on the
 * card. Detail stays, but quietly: muted words, no boxes or chips, labels
 * only where a group would otherwise be unclear. One type scale: 18px names,
 * 14px body, 12px for the quiet lines. HoverCard sets width and padding.
 */

/** Who or what it is: a picture, the name, and one muted line of facts under it. */
function CardHeader({ picture, name, sub }: { picture: ReactNode; name: string; sub?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {picture}
      <div className="min-w-0 flex-1">
        <p className="m-0 text-lg leading-tight font-extrabold text-balance">{name}</p>
        {sub && <p className="m-0 mt-0.5 text-xs text-ink-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** The card's one divider: what it does, below the facts and numbers. */
const DIVIDED = "mt-4 border-t border-line pt-3";

/** A line of words joined by middle dots. */
function Dotted({ parts }: { parts: ReactNode[] }) {
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          {part}
        </span>
      ))}
    </>
  );
}

/**
 * What the game tells you when you point at a unit, in three groups: who it
 * is (portrait framed in its cost colour, name, "3-cost · Magic Tank ·
 * Melee", its traits on small plates, the items it holds); its health and
 * attack damage at 1, 2 and 3 stars with its other stats on one quiet line;
 * then its ability with its mana. Notes (other forms, numbers only the game
 * shows) come last, one quiet line each, only when they apply.
 */
export function UnitInfo({ unit, items = [] }: { unit: UnitView; items?: ItemView[] }) {
  const own = new Set(unit.traits.map((t) => t.id));
  const formTraits = [
    ...new Map((unit.forms ?? []).flatMap((f) => f.traits).filter((t) => !own.has(t.id)).map((t) => [t.id, t.name])).values(),
  ];
  const stats = unit.stats;
  const startMana = stats?.startMana ?? null;
  const maxMana = stats?.maxMana ?? unit.mana;
  const ability = unit.ability;
  const missing = ability ? !ability.lines || (ability.gaps ?? 0) > 0 : false;
  const facts: ReactNode[] = [];
  if (unit.cost > 0) facts.push(`${unit.cost}-cost`);
  if (unit.role) facts.push(`${roleName(unit.role)}${unit.role.estimated ? " (our estimate)" : ""}`);
  facts.push(unit.ranged ? "Ranged" : "Melee");
  return (
    <div>
      <CardHeader
        picture={
          <UnitPortrait
            unit={unit}
            sizes="96px"
            className={`size-11 shrink-0 rounded-lg ring-2 ring-offset-2 ring-offset-paper ${COST_RING[unit.cost] ?? "ring-cost-1"}`}
          />
        }
        name={unit.name}
        sub={<Dotted parts={facts} />}
      />
      {unit.traits.length > 0 && (
        <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-x-3 gap-y-1 p-0" aria-label="Traits">
          {unit.traits.map((trait) => (
            <li key={trait.id} className="flex items-center gap-1.5 text-ink-muted">
              <TraitHex tier="inactive" iconUrl={trait.iconUrl} size={16} />
              {trait.name}
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <p className="m-0 mt-2 flex items-center gap-2 text-xs text-ink-muted">
          Holding
          <span className="flex gap-1">
            {items.map((item, i) => (
              <span key={`${item.id}-${i}`} title={item.name} className="flex">
                <ItemPicture item={item} size={20} />
                <span className="sr-only">{item.name}</span>
              </span>
            ))}
          </span>
        </p>
      )}
      {stats && <StatBlock stats={stats} longRange={Boolean(unit.longRange)} />}
      {ability && (
        <section className={DIVIDED}>
          <p className="m-0 flex items-baseline justify-between gap-3">
            <span className="font-extrabold">{ability.name}</span>
            {maxMana !== null && maxMana > 0 && (
              <span className="shrink-0 text-xs text-sky tabular">
                {startMana !== null ? `${startMana} / ${maxMana}` : maxMana} mana
              </span>
            )}
          </p>
          <CardClamp>
            <AbilityLines ability={ability} />
          </CardClamp>
        </section>
      )}
      {(formTraits.length > 0 || missing) && (
        <div className="mt-3 space-y-0.5 text-xs text-ink-muted">
          {formTraits.length > 0 && <p className="m-0">Other forms add {formTraits.join(", ")}.</p>}
          {missing && <p className="m-0">{MISSING_NUMBERS}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * Health and attack damage as a two-row table, one column per star level
 * under a small star header; the stats that do not change with stars on one
 * quiet line under it (range only when it reaches further than most ranged
 * units: "Ranged" or "Melee" above already says the rest).
 */
function StatBlock({ stats, longRange }: { stats: UnitStats; longRange: boolean }) {
  const byStar = statsByStar(stats);
  const perStar = [
    { label: "Health", values: byStar.health },
    { label: "Attack damage", values: byStar.attackDamage },
  ].filter((row): row is { label: string; values: number[] } => row.values !== null);
  const others = [
    { label: "Attack speed", value: stats.attackSpeed },
    { label: "Armor", value: stats.armor },
    { label: "Magic resist", value: stats.magicResist },
    ...(longRange ? [{ label: "Range", value: stats.range }] : []),
  ].filter((s): s is { label: string; value: number } => s.value !== null && s.value !== undefined);
  if (perStar.length === 0 && others.length === 0) return null;
  return (
    <div className="mt-4">
      {perStar.length > 0 && (
        <table className="w-full border-collapse text-sm tabular">
          <thead>
            <tr>
              <th className="p-0 text-left">
                <span className="sr-only">Stat</span>
              </th>
              {[1, 2, 3].map((n) => (
                <th key={n} scope="col" className="w-16 p-0 pb-0.5 text-right font-normal">
                  <span className="inline-flex justify-end" style={{ fontSize: 10 }}>
                    <StarMark stars={n} plain />
                  </span>
                  <span className="sr-only">{n} star</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {perStar.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="p-0 py-px text-left text-xs font-normal whitespace-nowrap text-ink-muted">
                  {row.label}
                </th>
                {row.values.map((v, i) => (
                  <td key={i} className="p-0 py-px text-right font-semibold whitespace-nowrap">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {others.length > 0 && (
        <p className="m-0 mt-1.5 text-xs text-ink-muted tabular">
          <Dotted
            parts={others.map((s) => (
              <span key={s.label} className="whitespace-nowrap">
                {s.label} <span className="text-ink">{s.value}</span>
              </span>
            ))}
          />
        </p>
      )}
    </div>
  );
}

/** Colour of each scaling word (what makes the number bigger). */
const SCALE_TONE: Record<string, string> = {
  AP: "text-magic",
  AD: "text-attack",
  Health: "text-correct",
  Armour: "text-accent",
  MR: "text-sky",
};

/** Per-star numbers in the text's own weight family, just brighter; what they scale with as a small coloured word. */
function AbilityNumber({ part }: { part: Exclude<AbilitySegment, string> }) {
  const suffix = part.pct ? "%" : "";
  const spoken = part.n.length === 3 ? `${part.n.join(suffix + ", ")}${suffix} at 1, 2 and 3 stars` : undefined;
  return (
    <span className="whitespace-nowrap">
      <span className="font-semibold text-ink tabular" aria-label={spoken}>
        {part.n.map((n) => `${n}${suffix}`).join("/")}
      </span>
      {part.scale?.map((tag) => (
        <span key={tag} className={`ml-0.5 text-xs font-bold ${SCALE_TONE[tag] ?? "text-ink-muted"}`}>
          {tag}
        </span>
      ))}
    </span>
  );
}

const MISSING_NUMBERS = "Some numbers are only shown in the game.";

/** The ability's lines, with per-star numbers where the fetch saved them, else the plain text. */
function AbilityLines({ ability }: { ability: UnitAbility }) {
  const lines: ReactNode[] = ability.lines
    ? ability.lines.map((line) => line.map((part, j) => (typeof part === "string" ? part : <AbilityNumber key={j} part={part} />)))
    : ability.text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <p key={i} className="m-0 mt-1 text-ink-muted">
          {line}
        </p>
      ))}
    </>
  );
}

/** A unit in a trait's member list: enough to picture and name it. */
export type TraitMember = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl">;

/**
 * What the game tells you when you point at a trait: its badge, what it does,
 * each step on a plate in its tier colour with what it gives, and its units
 * by cost. With `count` the header says how many you have, the step reached
 * is marked and later steps are dimmed; `onBoard` marks the members in the
 * picture.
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
  const tiers = stepTiers(trait);
  const tier = count === undefined ? (tiers[0] ?? "inactive") : tierAt(trait, count);
  let reached = -1;
  trait.breakpoints.forEach((n, i) => {
    if (count !== undefined && count >= n) reached = i;
  });
  const byCost = [...members].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;
  let status: string | undefined;
  if (count !== undefined) {
    if (tier !== "inactive") status = `${units(count)}: ${TIER_WORD[tier]}${nextAt ? ` · next step at ${nextAt}` : ""}`;
    else if (nextAt) status = `${units(count)}: ${nextAt - count} more ${nextAt - count === 1 ? "switches" : "switch"} it on`;
    else status = units(count);
  }
  return (
    <div>
      <CardHeader picture={<TraitHex tier={tier} iconUrl={trait.iconUrl} size={34} />} name={trait.name} sub={status} />
      {trait.summary && <p className="m-0 mt-3 text-ink-muted">{trait.summary}</p>}
      {trait.steps.length > 0 && (
        <ul className="m-0 mt-3 list-none space-y-0.5 p-0">
          {trait.steps.map((step, i) => {
            const at = trait.breakpoints.indexOf(step.units);
            const stepTier = tiers[at] ?? tiers[Math.min(i, tiers.length - 1)] ?? "bronze";
            const current = count !== undefined && at === reached;
            const ahead = count !== undefined && at > reached;
            return (
              <li
                key={`${step.units}-${i}`}
                className={`-mx-1.5 flex items-start gap-2 rounded-md px-1.5 py-0.5 ${current ? "bg-raised" : ""} ${ahead ? "text-ink-muted" : "text-ink"}`}
              >
                <StepHex units={step.units} tier={stepTier} size={20} faded={ahead} />
                <span className="min-w-0 pt-px">
                  <span className="sr-only">
                    {step.units} units, {TIER_WORD[stepTier]}
                    {current ? ", you are here" : ""}:{" "}
                  </span>
                  {step.text}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {byCost.length > 0 && (
        <section className={DIVIDED}>
          <h4 className="m-0 mb-1.5 text-xs font-normal text-ink-muted">Units with {trait.name}, cheapest first</h4>
          <ul className="m-0 flex list-none flex-wrap gap-x-2.5 gap-y-1 p-0 text-xs">
            {byCost.map((member) => {
              const here = onBoard.includes(member.id);
              return (
                <li key={member.id} className={`flex items-center gap-1 ${here ? "font-bold text-ink" : "text-ink-muted"}`}>
                  <UnitPortrait unit={member} sizes="40px" edge className={`size-5 rounded-full ${here ? "" : "opacity-80"}`} />
                  {member.name}
                  {here && <span className="sr-only"> (in the picture)</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Who wants an item, by the plain stats it gives (only when they are all one kind). */
const WANTED_BY: Record<string, string> = {
  defensive: "Good on a unit in front that takes the hits (a tank).",
  offensive: "Good on a unit that deals the damage (a carry).",
};

/** Words joined as a list: "a, b and c". */
function listWords(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Words joined with commas: "a, b, c". */
const commaList = (words: string[]) => words.join(", ");

/**
 * What the game tells you when you point at an item, in one shape for every
 * kind: its picture and name with its kind under it (part, finished item,
 * emblem, radiant item, artifact...), the stats it gives with their values,
 * what it does in the game's own words with the numbers in them (an emblem:
 * the trait the holder also counts as), then, under the card's one divider,
 * how it is made (its two parts, or for a radiant item the item it upgrades),
 * and who wants it when its stats say. Notes come last, one quiet line each,
 * only when they apply.
 */
export function ItemInfo({ item }: { item: ItemView }) {
  const kind = item.categoryLabel ?? (item.isComponent ? "Item part" : item.recipe ? "Finished item" : null);
  const sub = [kind, item.unique ? "One per unit" : null].filter(Boolean).join(" · ");
  const wanted = item.statKind && !item.isComponent && item.category !== "emblem" ? WANTED_BY[item.statKind] : null;
  const lines = item.description ? item.description.split("\n") : [];
  const notCraftable = item.category === "emblem" && !item.recipe;
  return (
    <div>
      <CardHeader picture={<ItemPicture item={item} size={40} />} name={item.name} sub={sub || undefined} />
      {item.statLine && item.statLine.length > 0 && (
        <p className="m-0 mt-2.5 text-sm font-semibold text-ink tabular">{commaList(item.statLine)}</p>
      )}
      {(item.trait || lines.length > 0 || item.combinesInto) && (
        <div className="mt-2">
          {item.trait && (
            <p className="m-0 text-ink-muted">
              The holder also counts as {/^[aeiou]/i.test(item.trait.name) ? "an" : "a"}{" "}
              <span className="inline-flex items-center gap-1 align-bottom font-semibold whitespace-nowrap text-ink">
                <TraitHex tier="inactive" iconUrl={item.trait.iconUrl} size={16} />
                {item.trait.name}
              </span>
              .
            </p>
          )}
          {item.combinesInto && (
            <p className="m-0 text-ink-muted">Used to make {listWords(item.combinesInto)}.</p>
          )}
          {lines.length > 0 && (
            <CardClamp>
              {lines.map((line, i) => (
                <p key={i} className={`m-0 text-ink-muted ${i > 0 || item.trait ? "mt-1" : ""}`}>
                  {line}
                </p>
              ))}
            </CardClamp>
          )}
        </div>
      )}
      {(item.recipe || item.radiantOf || notCraftable || wanted) && (
        <div className={`${DIVIDED} space-y-1.5 text-xs text-ink-muted`}>
          {item.recipe && (
            <p className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              Made from
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-ink">
                <ItemPicture item={item.recipe[0]} size={20} />
                {item.recipe[0].name}
              </span>
              <span aria-hidden="true">+</span>
              <span className="sr-only">and</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-ink">
                <ItemPicture item={item.recipe[1]} size={20} />
                {item.recipe[1].name}
              </span>
            </p>
          )}
          {item.radiantOf && (
            <p className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              The upgraded form of
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-ink">
                <ItemPicture item={item.radiantOf} size={20} />
                {item.radiantOf.name}
              </span>
            </p>
          )}
          {notCraftable && <p className="m-0">Not made from parts.</p>}
          {wanted && <p className="m-0">{wanted}</p>}
        </div>
      )}
      {item.missingNumbers && <p className="m-0 mt-3 text-xs text-ink-muted">{MISSING_NUMBERS}</p>}
    </div>
  );
}

/** An item's picture at a size, or an empty tile without one. Shared by every item list. */
export function ItemPicture({ item, size }: { item: ItemRef; size: number }) {
  const box = { width: size, height: size };
  return item.imageUrl ? (
    <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="shrink-0 rounded-md ring-1 ring-game-deep" />
  ) : (
    <span aria-hidden="true" style={box} className="shrink-0 rounded-md bg-sunken" />
  );
}
