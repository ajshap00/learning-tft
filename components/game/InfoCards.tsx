import Image from "next/image";
import { CoinIcon } from "@/components/lesson/icons";
import type { ItemRef, ItemView, TraitView, UnitView } from "@/lib/sets/catalog";
import type { AbilitySegment, UnitAbility, UnitStats } from "@/lib/sets/lookup";
import { roleName } from "@/lib/sets/roles";
import { statsByStar } from "@/lib/sets/star-stats";
import { UnitPortrait } from "./UnitPortrait";

/**
 * What the game tells you when you point at a unit, in the order its own card
 * uses: portrait, name and cost; role (marked when it is our estimate); traits
 * with their icons; base stats; then the ability with its mana and, where the
 * game files give them, its numbers for 1, 2 and 3 stars and what each scales
 * with. Numbers the files lack are left out of the sentence, and the card says
 * so. A unit with other forms lists the traits those forms bring.
 */
export function UnitInfo({ unit }: { unit: UnitView }) {
  const own = new Set(unit.traits.map((t) => t.id));
  const formTraits = [
    ...new Map((unit.forms ?? []).flatMap((f) => f.traits).filter((t) => !own.has(t.id)).map((t) => [t.id, t.name])).values(),
  ];
  const stats = unit.stats;
  const startMana = stats?.startMana ?? null;
  const maxMana = stats?.maxMana ?? unit.mana;
  return (
    <div>
      <div className="flex items-center gap-3">
        <UnitPortrait unit={unit} sizes="88px" edge className="size-11 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-extrabold">{unit.name}</p>
          {unit.role && (
            <p className={`mt-0.5 text-xs font-bold ${DAMAGE_TONE[unit.role.damage] ?? "text-ink-muted"}`}>
              {roleName(unit.role)}
              {unit.role.estimated && <span className="font-normal"> (our estimate)</span>}
            </p>
          )}
        </div>
        <p className="flex shrink-0 flex-col items-end gap-1">
          {unit.cost > 0 && (
            <span className="flex items-center gap-1 font-display text-accent">
              <CoinIcon size={14} />
              {unit.cost}-cost
            </span>
          )}
          <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-bold text-ink-muted">
            {unit.ranged ? "Ranged" : "Melee"}
          </span>
        </p>
      </div>
      {unit.traits.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0">
          {unit.traits.map((trait) => (
            <li key={trait.id} className="flex items-center gap-1.5 rounded-full bg-surface py-0.5 pr-2.5 pl-1 text-xs font-bold">
              {trait.iconUrl ? (
                <Image src={trait.iconUrl} alt="" width={16} height={16} className="size-4 shrink-0" />
              ) : (
                <span aria-hidden="true" className="size-4 shrink-0" />
              )}
              {trait.name}
            </li>
          ))}
        </ul>
      )}
      {formTraits.length > 0 && (
        <p className="mt-1.5 text-ink-muted">
          <span className="font-bold text-ink">Other forms: </span>
          {formTraits.join(", ")}
        </p>
      )}
      {stats && <StatGrid stats={stats} showMana={!unit.ability} />}
      {unit.ability && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="flex items-baseline justify-between gap-3">
            <span className="font-extrabold">{unit.ability.name}</span>
            {maxMana !== null && maxMana > 0 && (
              <span className="shrink-0 text-xs font-bold text-sky tabular">
                {startMana !== null ? `${startMana} / ${maxMana}` : maxMana} mana
              </span>
            )}
          </p>
          <AbilityLines ability={unit.ability} />
        </div>
      )}
      {unit.numbersFrom && (
        <p className="mt-3 border-t border-line pt-2 text-xs text-ink-muted">Some numbers from {unit.numbersFrom}&apos;s unit data.</p>
      )}
    </div>
  );
}

/** Each stat's label, in the order the game lists them. */
const STAT_ROWS: { key: keyof UnitStats; label: string }[] = [
  { key: "health", label: "Health" },
  { key: "attackDamage", label: "Attack damage" },
  { key: "attackSpeed", label: "Attack speed" },
  { key: "armor", label: "Armor" },
  { key: "magicResist", label: "Magic resist" },
  { key: "range", label: "Range" },
];

/** Base stats, two to a row, label then value. Health and attack damage show 1/2/3 stars. */
/** Mana appears here only when the card has no ability section; otherwise it sits beside the ability name. */
function StatGrid({ stats, showMana }: { stats: UnitStats; showMana: boolean }) {
  const byStar = statsByStar(stats);
  const cells = STAT_ROWS.flatMap(({ key, label }) => {
    const value = stats[key];
    if (value === null) return [];
    const stars = key === "health" ? byStar.health : key === "attackDamage" ? byStar.attackDamage : null;
    const shown = key === "range" ? `${value} ${value === 1 ? "hex" : "hexes"}` : stars ? stars.join("/") : String(value);
    return [{ key, label, value: shown, tone: "", wide: stars !== null && shown.length > 9 }];
  });
  if (showMana && stats.maxMana !== null && stats.maxMana > 0) {
    cells.push({ key: "maxMana", label: "Mana", value: `${stats.startMana ?? 0} / ${stats.maxMana}`, tone: "text-sky", wide: false });
  }
  if (cells.length === 0) return null;
  const perStar = [byStar.health && "health", byStar.attackDamage && "attack damage"].filter(Boolean);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <dl className="m-0 grid grid-flow-row-dense grid-cols-2 gap-x-4 gap-y-1">
        {cells.map(({ key, label, value, tone, wide }) => (
          <div key={key} className={`flex min-w-0 items-baseline justify-between gap-2 ${wide ? "col-span-2" : ""}`}>
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className={`m-0 font-bold tabular ${tone}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {perStar.length > 0 && (
        <p className="mt-2 text-xs text-ink-muted">
          {perStar.join(" and ").replace(/^./, (c) => c.toUpperCase())} at 1/2/3 stars; other stats at 1 star.
        </p>
      )}
    </div>
  );
}

/** A role's damage type in its colour, the same as in the role chart picture. */
const DAMAGE_TONE: Record<string, string> = { attack: "text-attack", magic: "text-magic" };

/** Colour of each scaling tag: what makes the number bigger. */
const SCALE_TONE: Record<string, string> = {
  AP: "text-magic",
  AD: "text-attack",
  Health: "text-correct",
  Armour: "text-accent",
  MR: "text-accent",
};

function AbilityNumber({ part }: { part: Exclude<AbilitySegment, string> }) {
  const suffix = part.pct ? "%" : "";
  const spoken = part.n.length === 3 ? `${part.n.join(suffix + ", ")}${suffix} at 1, 2 and 3 stars` : undefined;
  return (
    <span className="whitespace-nowrap">
      <strong className="font-extrabold text-ink tabular" aria-label={spoken}>
        {part.n.map((n) => `${n}${suffix}`).join("/")}
      </strong>
      {part.scale?.map((tag) => (
        <span key={tag} className={`ml-1 rounded bg-surface px-1 text-xs font-bold ${SCALE_TONE[tag] ?? "text-ink-muted"}`}>
          {tag}
        </span>
      ))}
    </span>
  );
}

/**
 * The ability's lines: with per-star numbers highlighted where the fetch saved
 * them, else the plain text. Says when the game alone shows some numbers.
 */
function AbilityLines({ ability }: { ability: UnitAbility }) {
  if (!ability.lines) {
    return (
      <>
        {ability.text.split("\n").map((line, i) => (
          <p key={i} className="mt-1.5 text-ink-muted">
            {line}
          </p>
        ))}
        <p className="mt-2 text-xs text-ink-muted">Exact numbers are shown in the game.</p>
      </>
    );
  }
  const shown = ability.lines.flat().filter((part) => typeof part !== "string").length;
  const gaps = ability.gaps ?? 0;
  return (
    <>
      {ability.lines.map((line, i) => (
        <p key={i} className="mt-1.5 text-ink-muted">
          {line.map((part, j) => (typeof part === "string" ? part : <AbilityNumber key={j} part={part} />))}
        </p>
      ))}
      {gaps > 0 && (
        <p className="mt-2 text-xs text-ink-muted">
          {shown > 0 ? "Some numbers are only shown in the game." : "Exact numbers are shown in the game."}
        </p>
      )}
    </>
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
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <ItemPicture item={item.recipe[0]} size={20} />
            {item.recipe[0].name}
          </span>
          <span aria-hidden="true">+</span>
          <span className="sr-only">and</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <ItemPicture item={item.recipe[1]} size={20} />
            {item.recipe[1].name}
          </span>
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
