import Image from "next/image";
import type { ReactNode } from "react";
import { CoinIcon } from "@/components/lesson/icons";
import type { ItemRef, ItemView, TraitView, UnitView } from "@/lib/sets/catalog";
import type { AbilitySegment, UnitAbility, UnitStats } from "@/lib/sets/lookup";
import { roleName } from "@/lib/sets/roles";
import { statsByStar } from "@/lib/sets/star-stats";
import { stepTiers, tierAt, TIER_WORD } from "@/lib/sets/tiers";
import { StarMark } from "./StarMark";
import { StepHex, TraitBadge, TraitHex } from "./TraitBadge";
import { COST_RING, UnitPortrait } from "./UnitPortrait";

/*
 * The three hover cards (unit, trait, item) share one structure, like a
 * well-made game tooltip: a header band (picture, name, what it is), then
 * blocks separated by hairlines, each with a small label. One type scale:
 * 18px names, 14px body, 12px labels and chips. HoverCard sets the width
 * and padding; the header band bleeds to the card's edges.
 */

/** The header band: a picture, the name, a line under it and chips on the right. */
function CardHeader({ picture, name, sub, chips }: { picture: ReactNode; name: string; sub?: ReactNode; chips?: ReactNode }) {
  return (
    <div className="-mx-4 -mt-4 flex items-center gap-3 rounded-t-card border-b border-line bg-sunken px-4 py-3">
      {picture}
      <div className="min-w-0 flex-1">
        <p className="text-lg leading-tight font-extrabold text-balance">{name}</p>
        {sub && <p className="mt-0.5 text-xs font-bold text-ink-muted">{sub}</p>}
      </div>
      {chips && <div className="flex shrink-0 flex-col items-end gap-1">{chips}</div>}
    </div>
  );
}

/** A block of a card: a hairline above, a small label, then its content. */
function Block({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-3 border-t border-line pt-3">
      <h4 className="m-0 mb-1.5 flex items-baseline justify-between gap-3 text-xs font-bold tracking-wide text-ink-muted uppercase">
        <span>{label}</span>
        {aside}
      </h4>
      {children}
    </section>
  );
}

function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-bold whitespace-nowrap ${className}`}>{children}</span>;
}

/** A role's damage type in its colour, the same as in the role chart picture. */
const DAMAGE_TONE: Record<string, string> = { attack: "text-attack", magic: "text-magic" };

/**
 * What the game tells you when you point at a unit: a header band (portrait
 * in its cost colour, name, role, "N-cost" and melee or ranged), its traits
 * as plain badges, the items it holds (when a picture gives it some), its
 * stats with health and attack damage per star level in three aligned
 * columns, then its ability with its mana, the per-star numbers set off and
 * what each scales with.
 */
export function UnitInfo({ unit, items = [] }: { unit: UnitView; items?: ItemView[] }) {
  const own = new Set(unit.traits.map((t) => t.id));
  const formTraits = [
    ...new Map((unit.forms ?? []).flatMap((f) => f.traits).filter((t) => !own.has(t.id)).map((t) => [t.id, t])).values(),
  ];
  const stats = unit.stats;
  const startMana = stats?.startMana ?? null;
  const maxMana = stats?.maxMana ?? unit.mana;
  return (
    <div>
      <CardHeader
        picture={
          <UnitPortrait
            unit={unit}
            sizes="96px"
            className={`size-12 shrink-0 rounded-lg ring-2 ring-offset-2 ring-offset-sunken ${COST_RING[unit.cost] ?? "ring-cost-1"}`}
          />
        }
        name={unit.name}
        sub={
          unit.role ? (
            <span className={DAMAGE_TONE[unit.role.damage] ?? ""}>
              {roleName(unit.role)}
              {unit.role.estimated && <span className="font-normal text-ink-muted"> (our estimate)</span>}
            </span>
          ) : undefined
        }
        chips={
          <>
            {unit.cost > 0 && (
              <Chip className="text-accent">
                <CoinIcon size={12} />
                {unit.cost}-cost
              </Chip>
            )}
            <Chip className="text-ink-muted">{unit.ranged ? "Ranged" : "Melee"}</Chip>
          </>
        }
      />
      {(unit.traits.length > 0 || formTraits.length > 0) && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-3 gap-y-1.5 p-0 text-sm">
          {unit.traits.map((trait) => (
            <li key={trait.id} className="flex">
              <TraitBadge name={trait.name} iconUrl={trait.iconUrl} tier="inactive" size={20} />
            </li>
          ))}
          {formTraits.map((trait) => (
            <li key={trait.id} className="flex items-center gap-1 text-ink-muted">
              <TraitBadge name={trait.name} iconUrl={trait.iconUrl} tier="inactive" size={20} className="opacity-80" />
              <span className="text-xs">(other form)</span>
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <Block label="Holding">
          <ul className="m-0 list-none space-y-1 p-0">
            {items.map((item, i) => (
              <li key={`${item.id}-${i}`} className="flex items-center gap-2">
                <ItemPicture item={item} size={24} />
                <span className="font-bold">{item.name}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {stats && <StatBlock stats={stats} />}
      {unit.ability && (
        <Block
          label="Ability"
          aside={
            maxMana !== null && maxMana > 0 ? (
              <span className="normal-case tracking-normal text-sky tabular">
                {startMana !== null ? `${startMana} / ${maxMana}` : maxMana} mana
              </span>
            ) : undefined
          }
        >
          <p className="m-0 font-extrabold">{unit.ability.name}</p>
          <AbilityLines ability={unit.ability} />
        </Block>
      )}
    </div>
  );
}

/** Stats with one value, in the order the game lists them. */
const SINGLE_STATS: { key: keyof UnitStats; label: string }[] = [
  { key: "attackSpeed", label: "Attack speed" },
  { key: "armor", label: "Armor" },
  { key: "magicResist", label: "Magic resist" },
  { key: "range", label: "Range" },
];

/**
 * Health and attack damage as a small table, one column per star level
 * under a star header; the stats that do not change with stars as label and
 * value pairs, two to a row. Tabular numbers, nothing wraps.
 */
function StatBlock({ stats }: { stats: UnitStats }) {
  const byStar = statsByStar(stats);
  const perStar = [
    { label: "Health", values: byStar.health },
    { label: "Attack damage", values: byStar.attackDamage },
  ].filter((row): row is { label: string; values: number[] } => row.values !== null);
  const singles = SINGLE_STATS.flatMap(({ key, label }) => {
    const value = stats[key];
    if (value === null || value === undefined || Array.isArray(value)) return [];
    return [{ key, label, value: key === "range" ? `${value} ${value === 1 ? "hex" : "hexes"}` : String(value) }];
  });
  if (perStar.length === 0 && singles.length === 0) return null;
  return (
    <Block label="Stats">
      {perStar.length > 0 && (
        <table className="w-full border-collapse text-sm tabular">
          <thead>
            <tr>
              <th className="p-0 text-left">
                <span className="sr-only">Stat</span>
              </th>
              {[1, 2, 3].map((n) => (
                <th key={n} scope="col" className="w-[4.25rem] p-0 pb-1 text-right text-xs font-bold">
                  <span className="inline-flex justify-end" style={{ fontSize: 11 }}>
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
                <th scope="row" className="p-0 py-0.5 text-left text-xs font-normal whitespace-nowrap text-ink-muted">
                  {row.label}
                </th>
                {row.values.map((v, i) => (
                  <td key={i} className={`p-0 py-0.5 text-right font-bold whitespace-nowrap ${i === 0 ? "text-ink" : "text-ink/85"}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {singles.length > 0 && (
        <dl className={`m-0 grid grid-cols-2 gap-x-4 gap-y-0.5 ${perStar.length > 0 ? "mt-2 border-t border-dashed border-line pt-2" : ""}`}>
          {singles.map(({ key, label, value }) => (
            <div key={key} className="flex min-w-0 items-baseline justify-between gap-2">
              <dt className="text-xs whitespace-nowrap text-ink-muted">{label}</dt>
              <dd className="m-0 text-sm font-bold whitespace-nowrap tabular">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Block>
  );
}

/** Colour of each scaling tag (what makes the number bigger), on a tint of the same colour. */
const SCALE_TONE: Record<string, string> = {
  AP: "text-magic bg-magic/15",
  AD: "text-attack bg-attack/15",
  Health: "text-correct bg-correct/15",
  Armour: "text-accent bg-accent/15",
  MR: "text-sky bg-sky/15",
};

function AbilityNumber({ part }: { part: Exclude<AbilitySegment, string> }) {
  const suffix = part.pct ? "%" : "";
  const spoken = part.n.length === 3 ? `${part.n.join(suffix + ", ")}${suffix} at 1, 2 and 3 stars` : undefined;
  return (
    <span className="whitespace-nowrap">
      <strong className="font-extrabold text-ink tabular" aria-label={spoken}>
        {part.n.map((n, i) => (
          <span key={i}>
            {i > 0 && <span className="px-px font-normal text-ink-muted">/</span>}
            {n}
            {suffix}
          </span>
        ))}
      </strong>
      {part.scale?.map((tag) => (
        <span key={tag} className={`ml-1 rounded px-1 py-px align-[1px] text-xs font-bold ${SCALE_TONE[tag] ?? "bg-surface text-ink-muted"}`}>
          {tag}
        </span>
      ))}
    </span>
  );
}

const MISSING_NUMBERS = "Some numbers are only shown in the game.";

/** The ability's lines, with per-star numbers set off where the fetch saved them, else the plain text. */
function AbilityLines({ ability }: { ability: UnitAbility }) {
  if (!ability.lines) {
    return (
      <>
        {ability.text.split("\n").map((line, i) => (
          <p key={i} className="m-0 mt-1 text-ink-muted">
            {line}
          </p>
        ))}
        <p className="m-0 mt-2 text-xs text-ink-muted">{MISSING_NUMBERS}</p>
      </>
    );
  }
  return (
    <>
      {ability.lines.map((line, i) => (
        <p key={i} className="m-0 mt-1 text-ink-muted">
          {line.map((part, j) => (typeof part === "string" ? part : <AbilityNumber key={j} part={part} />))}
        </p>
      ))}
      {(ability.gaps ?? 0) > 0 && <p className="m-0 mt-2 text-xs text-ink-muted">{MISSING_NUMBERS}</p>}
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
  return (
    <div>
      <CardHeader
        picture={<TraitHex tier={tier} iconUrl={trait.iconUrl} size={36} />}
        name={trait.name}
        sub={count !== undefined ? (tier === "inactive" ? "Not active yet" : `Active · ${TIER_WORD[tier]}`) : undefined}
        chips={
          count !== undefined ? (
            <Chip className="text-ink tabular">
              {count}
              {nextAt ? ` of ${nextAt}` : ""} on board
            </Chip>
          ) : undefined
        }
      />
      {trait.summary && <p className="m-0 mt-3 text-ink-muted">{trait.summary}</p>}
      {trait.steps.length > 0 && (
        <ul className="m-0 mt-3 list-none space-y-1 p-0">
          {trait.steps.map((step, i) => {
            const at = trait.breakpoints.indexOf(step.units);
            const stepTier = tiers[at] ?? tiers[Math.min(i, tiers.length - 1)] ?? "bronze";
            const current = count !== undefined && at === reached;
            const ahead = count !== undefined && at > reached;
            return (
              <li
                key={`${step.units}-${i}`}
                className={`-mx-1.5 flex items-start gap-2 rounded-md px-1.5 py-1 ${current ? "bg-raised ring-1 ring-line-strong" : ""} ${
                  ahead ? "text-ink-muted" : "text-ink"
                }`}
              >
                <StepHex units={step.units} tier={stepTier} faded={ahead} />
                <span className="min-w-0 pt-0.5">
                  <span className="sr-only">
                    {step.units} units, {TIER_WORD[stepTier]}
                    {current ? ", you are here" : ""}:{" "}
                  </span>
                  {step.text}
                </span>
                {current && (
                  <span aria-hidden="true" className="ml-auto shrink-0 pt-0.5 text-xs font-bold text-accent">
                    Now
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {byCost.length > 0 && (
        <Block label={`Units (${byCost.length})`}>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {byCost.map((member) => {
              const here = onBoard.includes(member.id);
              return (
                <li
                  key={member.id}
                  className={`flex items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 text-xs font-bold ${
                    here ? "bg-raised text-ink ring-1 ring-accent" : "bg-surface text-ink-muted"
                  }`}
                >
                  <UnitPortrait unit={member} sizes="40px" edge className="size-5 rounded-full" />
                  {member.name}
                  {here && <span className="sr-only"> (in the picture)</span>}
                </li>
              );
            })}
          </ul>
        </Block>
      )}
    </div>
  );
}

/** Who wants an item, by the plain stats it gives (only when they are all one kind). */
const WANTED_BY: Record<string, string> = {
  defensive: "A unit in front that takes the hits (a tank).",
  offensive: "A unit that deals the damage (a carry).",
};

/**
 * What the game tells you when you point at an item: a header band (its
 * picture, name, and whether it is a part or a finished item), the stats it
 * gives as chips, what it does in the game's own words, what it is made from
 * with the parts' pictures, and what kind of unit wants it when its stats say.
 */
export function ItemInfo({ item }: { item: ItemView }) {
  return (
    <div>
      <CardHeader
        picture={<ItemPicture item={item} size={44} />}
        name={item.name}
        sub={item.isComponent ? <span className="text-retry">Item part</span> : item.recipe ? "Finished item" : undefined}
      />
      {item.statWords && item.statWords.length > 0 && (
        <p className="m-0 mt-3 flex flex-wrap gap-1.5">
          {item.statWords.map((word) => (
            <Chip key={word} className="text-ink">
              + {word}
            </Chip>
          ))}
        </p>
      )}
      {item.description ? (
        <div className="mt-3">
          {item.description.split("\n").map((line, i) => (
            <p key={i} className={`m-0 text-ink-muted ${i > 0 ? "mt-1.5" : ""}`}>
              {line}
            </p>
          ))}
        </div>
      ) : (
        <p className="m-0 mt-3 text-ink-muted">What it does is shown in the game.</p>
      )}
      {item.recipe && (
        <Block label="Made from">
          <ul className="m-0 list-none space-y-1 p-0">
            {item.recipe.map((part, i) => (
              <li key={`${part.id}-${i}`} className="flex items-center gap-2">
                <ItemPicture item={part} size={24} />
                {part.name}
              </li>
            ))}
          </ul>
        </Block>
      )}
      {item.statKind && !item.isComponent && (
        <Block label="Good on">
          <p className="m-0">{WANTED_BY[item.statKind]}</p>
        </Block>
      )}
    </div>
  );
}

function ItemPicture({ item, size }: { item: ItemRef; size: number }) {
  const box = { width: size, height: size };
  return item.imageUrl ? (
    <Image src={item.imageUrl} alt="" width={size} height={size} quality={90} style={box} className="shrink-0 rounded-md ring-1 ring-game-deep" />
  ) : (
    <span aria-hidden="true" style={box} className="shrink-0 rounded-md bg-sunken" />
  );
}
