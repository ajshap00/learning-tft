"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ItemArt, ItemFrame, ItemIcon } from "@/components/game/ItemIcon";
import { COST_FILL, UnitPortrait } from "@/components/game/UnitPortrait";
import { DragGhost, useDrag } from "@/components/game/useDrag";
import { ArrowRightIcon, CheckIcon, RetryIcon } from "@/components/lesson/icons";
import type { HeroRoundView } from "@/lib/hero-rounds/load";
import { gradeBuild, pairKey, proBuild, type HeroBuild, type HeroTier } from "@/lib/hero-rounds/types";
import { componentShortName, type ItemView } from "@/lib/sets/catalog";

/** An item made in this round: its two components and the unit it went to (null while in the tray). */
type Built = { key: number; id: string; parts: [string, string]; on: string | null };
type Pick = { kind: "part"; id: string } | { kind: "item"; key: number };

/** How each grade reads: its word, colour and icon. */
const VERDICT: Record<HeroTier, { word: string; text: string; ring: string; good: boolean }> = {
  great: { word: "Great build", text: "text-correct", ring: "ring-correct", good: true },
  good: { word: "Good build", text: "text-sky", ring: "ring-sky", good: true },
  weak: { word: "Weak build", text: "text-retry", ring: "ring-retry", good: false },
  oops: { word: "Oops", text: "text-primary", ring: "ring-primary", good: false },
};

/** A six-sided space, point up, like the board's spaces. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";
const COLS = 5;
const ROWS = 2;
const W = 100 / (COLS + 0.5);
const ROWS_TALL = 1 + (ROWS - 1) * 0.75;
const H = 100 / ROWS_TALL;

/** A component or item picture with no card of its own (it sits inside a button). */
function Art({ item, size }: { item: ItemView; size: number }) {
  return (
    <span className="relative inline-flex shrink-0 rounded-md">
      <ItemArt src={item.imageUrl} size={size} className="rounded-md" />
      <ItemFrame category={item.category} unframed={item.unframedIcon} />
    </span>
  );
}

/**
 * The hero's "Build your items" round: a small board with a carry and a tank
 * (the tank already holds an item whose label is the clue), four components
 * to combine into two items and hand out, one per unit. Drag a component onto
 * another (the line above the tray names what they make while over it), or
 * tap one then the other; drag or tap an item onto a unit. Every step works
 * with taps and the keyboard. An item can be pulled back apart until the
 * build is checked; then the card gives the grade, one line on why and the
 * pro pick, which it can lay onto the board. Everything comes from the
 * round's data file (data/hero-rounds); nothing is saved.
 */
export function HeroItems({ view }: { view: HeroRoundView }) {
  const { round, units, items, combos } = view;
  const root = useRef<HTMLElement>(null);
  const [built, setBuilt] = useState<Built[]>([]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [result, setResult] = useState<HeroBuild | null>(null);
  const [showPro, setShowPro] = useState(false);
  const nextKey = useRef(1);

  const used = new Set(built.flatMap((b) => b.parts));
  const loose = round.components.filter((c) => !used.has(c));
  const tray = built.filter((b) => b.on === null);
  const allPlaced = built.length * 2 === round.components.length && tray.length === 0;
  const pro = proBuild(round);
  const locked = result !== null;
  const name = (id: string) => items[id]?.name ?? id;
  const short = (id: string) => componentShortName(name(id));

  function combine(a: string, b: string) {
    const made = combos[pairKey(a, b)];
    if (!made || a === b) return;
    setBuilt((list) => [...list, { key: nextKey.current++, id: made, parts: [a, b], on: null }]);
    setPick(null);
    setPeek(null);
  }

  /** Gives an item to a unit; an item the unit already had goes back to the tray. */
  function place(key: number, unit: string) {
    setBuilt((list) => list.map((b) => (b.key === key ? { ...b, on: unit } : b.on === unit ? { ...b, on: null } : b)));
    setPick(null);
  }

  function split(key: number) {
    setBuilt((list) => list.filter((b) => b.key !== key));
    setPick(null);
  }

  function tapPart(id: string) {
    if (locked) return;
    if (pick?.kind === "part" && pick.id !== id) combine(pick.id, id);
    else setPick(pick?.kind === "part" && pick.id === id ? null : { kind: "part", id });
  }

  function tapItem(key: number) {
    if (locked) return;
    setPick(pick?.kind === "item" && pick.key === key ? null : { kind: "item", key });
  }

  function tapUnit(unit: string) {
    if (locked) return;
    if (pick?.kind === "item") return place(pick.key, unit);
    const held = built.find((b) => b.on === unit);
    if (held) setPick({ kind: "item", key: held.key });
  }

  const { drag, bind } = useDrag<Pick>({
    root,
    onStart: (source) => setPick(source),
    onDrop: (source, target) => {
      setPick(null);
      if (!target) return;
      const [kind, id] = target.split("=");
      if (source.kind === "part" && kind === "part") combine(source.id, id);
      if (source.kind === "item" && kind === "unit") place(source.key, id);
    },
  });

  function check() {
    const placement = Object.fromEntries(built.filter((b) => b.on).map((b) => [b.on as string, b.id]));
    setResult(gradeBuild(round, placement));
    setPick(null);
  }

  function reset() {
    setBuilt([]);
    setPick(null);
    setResult(null);
    setShowPro(false);
  }

  // The combination a drag or a picked component would make, named while over its partner.
  const overPart = drag?.over?.startsWith("part=") ? drag.over.slice(5) : null;
  const pickedPart = drag?.source.kind === "part" ? drag.source.id : pick?.kind === "part" ? pick.id : null;
  const partner = drag ? overPart : peek;
  const preview = pickedPart && partner && partner !== pickedPart ? combos[pairKey(pickedPart, partner)] : undefined;
  const overUnit = drag?.source.kind === "item" && drag.over?.startsWith("unit=") ? drag.over.slice(5) : null;
  const pickedItem = pick?.kind === "item" ? built.find((b) => b.key === pick.key) : undefined;

  /** The item each unit shows: the player's, or the pro pick once it is laid on the board. */
  const shownOn = (unit: string): { id: string; built?: Built; pro?: boolean } | null => {
    if (showPro && pro?.place?.[unit]) return { id: pro.place[unit], pro: true };
    const b = built.find((x) => x.on === unit);
    return b ? { id: b.id, built: b } : null;
  };

  const status = preview ? (
    <>
      <span className="font-bold text-ink">
        {short(pickedPart!)} + {short(partner!)} = {name(preview)}
      </span>
      <span className="text-ink-muted"> · {round.itemLines[preview]}</span>
    </>
  ) : pickedPart ? (
    `${name(pickedPart)} picked. Now the component to combine it with.`
  ) : pickedItem ? (
    `Now the unit to give ${name(pickedItem.id)} to.`
  ) : allPlaced ? (
    "Both items placed."
  ) : loose.length > 0 ? (
    "Drag a component onto another, or tap two."
  ) : (
    "Drag each item onto a unit, or tap it, then the unit."
  );

  const verdict = result ? VERDICT[result.tier] : null;
  // Where each unit stands: tanks on the front row, carries on the back row, side by side from the middle.
  const spaces = (["tank", "carry"] as const).flatMap((job, row) =>
    round.units.filter((u) => u.job === job).map((u, k, list) => ({ u, row, col: Math.min(COLS - 1, 1 + row + k - Math.floor((list.length - 1) / 2)) })),
  );

  return (
    <section ref={root} aria-labelledby="hero-items-title" className="rounded-card bg-surface p-5 text-left shadow-lift sm:p-6">
      <p className="m-0 text-sm font-bold text-ink-muted">
        Try a round <span aria-hidden="true">·</span> Items
      </p>
      <h2 id="hero-items-title" className="mt-1 text-xl leading-snug font-extrabold sm:text-2xl">
        {round.title}
      </h2>

      {/* The board: a picture of the two units and what they hold; the rows below say the same in words. */}
      <div
        aria-hidden="true"
        className="relative mx-auto mt-3 w-full max-w-[22rem]"
        style={{ aspectRatio: `${COLS + 0.5} / ${1.1547 * ROWS_TALL}`, containerType: "inline-size" }}
      >
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const row = Math.floor(i / COLS);
          const col = i % COLS;
          const u = spaces.find((x) => x.row === row && x.col === col)?.u;
          const unit = u ? units[u.unit] : undefined;
          const shown = u ? shownOn(u.unit) : null;
          const held = u ? [...u.holds.map((h) => h.item), ...(shown ? [shown.id] : [])] : [];
          return (
            <div
              key={i}
              data-drop={u && !locked ? `unit=${u.unit}` : undefined}
              onClick={u ? () => tapUnit(u.unit) : undefined}
              className={`absolute ${u && !locked ? "cursor-pointer" : ""}`}
              style={{ left: `${(col + (row % 2 ? 0.5 : 0)) * W}%`, top: `${row * H * 0.75}%`, width: `${W}%`, height: `${H}%` }}
            >
              <div
                style={{ clipPath: HEX }}
                className={`absolute inset-[3%] transition-colors duration-fast ${
                  unit ? (overUnit === u?.unit || (pickedItem && !locked) ? "bg-accent" : (COST_FILL[unit.cost] ?? "bg-cost-1")) : row === 1 ? "bg-raised/70" : "bg-raised/45"
                }`}
              />
              {unit && (
                <>
                  <div style={{ clipPath: HEX }} className="absolute inset-[9%]">
                    <UnitPortrait unit={unit} sizes="72px" card={false} className="absolute inset-0" />
                  </div>
                  <div className="absolute inset-x-0 bottom-[16%] flex justify-center gap-px">
                    {held.map((id, k) => (
                      <span
                        key={`${id}-${k}`}
                        className={`rounded-[3px] ring-1 ring-paper/80 ${shown?.pro && k === held.length - 1 ? "animate-pop [animation-delay:200ms]" : ""}`}
                      >
                        {items[id] && <Art item={items[id]} size={17} />}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Each unit as a place to drop an item: name, role, what it holds (with the clue), and its open slot. */}
      <ul className="m-0 mt-3 grid list-none gap-2 p-0">
        {round.units.map((u) => {
          const unit = units[u.unit];
          const shown = shownOn(u.unit);
          const target = !locked && (overUnit === u.unit || Boolean(pickedItem));
          return (
            <li
              key={u.unit}
              data-drop={!locked ? `unit=${u.unit}` : undefined}
              className={`flex min-w-0 items-center gap-2 rounded-control bg-raised/60 p-2 ring-2 transition-[box-shadow,background-color] duration-fast ${
                overUnit === u.unit ? "bg-raised ring-accent" : target ? "ring-accent/50" : "ring-transparent"
              }`}
            >
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => tapUnit(u.unit)}
                  aria-label={`${unit?.name ?? u.unit}, ${u.job === "carry" ? "your carry" : "your tank"}${pickedItem ? `: give ${name(pickedItem.id)}` : ""}`}
                  className="flex min-h-10 max-w-full cursor-pointer items-center rounded-control px-1 text-left text-base leading-tight font-bold disabled:cursor-default"
                >
                  <span className="min-w-0">
                    {unit?.name}
                    <span className="font-normal text-ink-muted">
                      {" "}
                      · {u.job === "carry" ? `your carry${unit?.role ? `, ${unit.role}` : ""}` : (unit?.role ?? "your tank")}
                    </span>
                  </span>
                </button>
                <span className="flex flex-wrap items-center gap-1 px-1 pb-0.5">
                  <span className="sr-only">Holds </span>
                  {u.holds.map((h) => (items[h.item] ? <ItemIcon key={h.item} item={items[h.item]} size={24} /> : null))}
                  {u.holds.map((h) =>
                    h.clue ? (
                      <span key={`${h.item}-clue`} className="rounded-md bg-accent-tint px-2 py-0.5 text-sm leading-tight font-bold text-accent">
                        {h.clue}
                      </span>
                    ) : null,
                  )}
                </span>
              </div>
              <Slot
                unitName={unit?.name ?? u.unit}
                shown={shown}
                items={items}
                locked={locked}
                picked={pick?.kind === "item" && pick.key === shown?.built?.key}
                bind={bind}
                onTap={tapItem}
                onEmpty={() => tapUnit(u.unit)}
                onSplit={split}
              />
            </li>
          );
        })}
      </ul>

      {!result ? (
        <>
          <p aria-live="polite" className="m-0 mt-3 min-h-[2.75rem] text-sm leading-snug text-ink-muted sm:text-base">
            {status}
          </p>
          {/* The tray: components still loose, and made items not yet given out. */}
          <div className="mt-1 flex min-h-[4.5rem] flex-wrap items-center gap-2 rounded-control bg-sunken p-2">
            {loose.map((id) => {
              const picked = pickedPart === id;
              const partnerHere = preview && partner === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-drop={`part=${id}`}
                  {...bind({ kind: "part", id })}
                  onClick={() => tapPart(id)}
                  onPointerEnter={() => setPeek(id)}
                  onPointerLeave={() => setPeek((p) => (p === id ? null : p))}
                  onFocus={() => setPeek(id)}
                  onBlur={() => setPeek((p) => (p === id ? null : p))}
                  aria-pressed={picked}
                  aria-label={name(id)}
                  className={`flex min-h-14 w-[4.25rem] cursor-grab touch-none flex-col items-center gap-1 rounded-control px-1 py-1.5 text-xs font-bold transition-[translate,background-color,box-shadow] duration-fast ease-snap active:cursor-grabbing ${
                    picked ? "-translate-y-1 bg-raised ring-2 ring-accent" : partnerHere ? "bg-raised ring-2 ring-accent/60" : "bg-surface hover:-translate-y-0.5 hover:bg-raised"
                  } ${drag?.source.kind === "part" && drag.source.id === id ? "opacity-40" : ""}`}
                >
                  {items[id] && <Art item={items[id]} size={34} />}
                  {short(id)}
                </button>
              );
            })}
            {tray.map((b) => (
              <ItemChip key={b.key} b={b} item={items[b.id]} line={round.itemLines[b.id]} picked={pick?.kind === "item" && pick.key === b.key} bind={bind} onTap={tapItem} onSplit={split} dim={drag?.source.kind === "item" && drag.source.key === b.key} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <button
              type="button"
              disabled={!allPlaced}
              onClick={check}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-3 text-base font-bold transition-[translate,box-shadow,background-color] duration-fast ease-snap ${
                allPlaced ? "cursor-pointer bg-primary text-on-primary shadow-press hover:bg-primary-strong active:translate-y-1 active:shadow-none" : "bg-raised text-ink-muted"
              }`}
            >
              Check my build
            </button>
            {built.length > 0 && (
              <button type="button" onClick={reset} className="inline-flex min-h-12 cursor-pointer items-center text-base font-bold text-ink-muted underline underline-offset-4 hover:text-ink">
                Start over
              </button>
            )}
          </div>
        </>
      ) : (
        <div aria-live="polite" className="mt-4 animate-rise border-t border-line pt-4">
          {verdict && (
            <p className={`m-0 inline-flex items-center gap-1.5 text-lg font-extrabold ${verdict.text}`}>
              {verdict.good ? <CheckIcon size={20} /> : <RetryIcon size={20} />}
              {verdict.word}
            </p>
          )}
          <p className="m-0 mt-1 text-base">{result.reason}</p>
          {pro?.place && (
            <div className="mt-3 rounded-control bg-raised/60 p-3">
              <p className="m-0 text-sm font-bold text-accent">{result.tier === "great" ? "That's the pro pick" : "Pro pick"}</p>
              <ul className="m-0 mt-1.5 grid list-none gap-1.5 p-0">
                {round.units.map((u) =>
                  pro.place?.[u.unit] && items[pro.place[u.unit]] ? (
                    <li key={u.unit} className="flex items-center gap-2 text-base">
                      <ItemIcon item={items[pro.place[u.unit]]} size={26} />
                      <span>
                        <span className="font-bold">{name(pro.place[u.unit])}</span> on {units[u.unit]?.name}
                      </span>
                    </li>
                  ) : null,
                )}
              </ul>
              {result.tier !== "great" && !showPro && (
                <button
                  type="button"
                  onClick={() => setShowPro(true)}
                  className="mt-1 inline-flex min-h-12 cursor-pointer items-center text-base font-bold text-primary underline underline-offset-4 hover:text-ink"
                >
                  Show it on the board
                </button>
              )}
            </div>
          )}
          <p className="m-0 mt-2 flex flex-wrap items-center gap-x-5">
            <button type="button" onClick={reset} className="inline-flex min-h-12 cursor-pointer items-center text-base font-bold text-ink-muted underline underline-offset-4 hover:text-ink">
              Try again
            </button>
            <Link href="/quizzes" className="group inline-flex min-h-12 items-center gap-1.5 text-base font-bold text-primary underline underline-offset-4 hover:text-ink">
              Try another board
              <ArrowRightIcon size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </p>
        </div>
      )}

      <DragGhost at={drag}>{drag && <Art item={items[drag.source.kind === "part" ? drag.source.id : (built.find((b) => drag.source.kind === "item" && b.key === drag.source.key)?.id ?? "")]} size={44} />}</DragGhost>
    </section>
  );
}

type BindFn = ReturnType<typeof useDrag<Pick>>["bind"];

/** A made item: drag it or tap it to pick it up; the round arrow pulls it back into its two components. */
function ItemChip({
  b,
  item,
  line,
  picked,
  bind,
  onTap,
  onSplit,
  dim = false,
  compact = false,
  locked = false,
}: {
  b: Built;
  item: ItemView | undefined;
  line?: string;
  picked: boolean;
  bind: BindFn;
  onTap: (key: number) => void;
  onSplit: (key: number) => void;
  dim?: boolean;
  compact?: boolean;
  locked?: boolean;
}) {
  const nameText = item?.name ?? b.id;
  return (
    <span
      className={`inline-flex min-w-0 animate-pop items-center rounded-control bg-surface ring-2 transition-[box-shadow,translate] duration-fast ${picked ? "-translate-y-1 ring-accent" : "ring-line-strong/60"} ${dim ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        disabled={locked}
        {...(locked ? {} : bind({ kind: "item", key: b.key }))}
        onClick={() => onTap(b.key)}
        aria-pressed={picked}
        aria-label={line ? `${nameText}: ${line}` : nameText}
        className={`flex min-h-12 min-w-0 items-center gap-2 rounded-control py-1 pr-1 pl-1.5 text-left ${locked ? "cursor-default" : "cursor-grab touch-none active:cursor-grabbing"}`}
      >
        {item && <Art item={item} size={compact ? 28 : 32} />}
        <span className={`min-w-0 leading-tight ${compact ? "hidden max-w-[7.5rem] min-[420px]:block" : "max-w-[9.5rem]"}`}>
          <span className="block text-sm font-bold">{nameText}</span>
          {line && !compact && <span className="block text-xs text-ink-muted">{line}</span>}
        </span>
      </button>
      {!locked && (
        <button
          type="button"
          onClick={() => onSplit(b.key)}
          aria-label={`Pull ${nameText} apart`}
          title="Pull apart"
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted hover:bg-raised hover:text-ink"
        >
          <RetryIcon size={16} />
        </button>
      )}
    </span>
  );
}

/** A unit's open slot: the item it got (or the pro pick laid on), or a dashed space that takes the picked item. */
function Slot({
  unitName,
  shown,
  items,
  locked,
  picked,
  bind,
  onTap,
  onEmpty,
  onSplit,
}: {
  unitName: string;
  shown: { id: string; built?: Built; pro?: boolean } | null;
  items: Record<string, ItemView>;
  locked: boolean;
  picked: boolean;
  bind: BindFn;
  onTap: (key: number) => void;
  onEmpty: () => void;
  onSplit: (key: number) => void;
}) {
  if (shown?.pro) {
    return (
      <span className="inline-flex min-h-12 shrink-0 animate-pop items-center gap-2 rounded-control bg-correct-tint px-2 ring-2 ring-correct [animation-delay:200ms]">
        {items[shown.id] && <Art item={items[shown.id]} size={28} />}
        <span className="hidden max-w-[7.5rem] text-sm leading-tight font-bold min-[420px]:block">{items[shown.id]?.name}</span>
      </span>
    );
  }
  if (shown?.built) {
    return <ItemChip b={shown.built} item={items[shown.id]} picked={picked} bind={bind} onTap={onTap} onSplit={onSplit} compact locked={locked} />;
  }
  return (
    <button
      type="button"
      disabled={locked}
      onClick={onEmpty}
      aria-label={`Open item slot on ${unitName}`}
      className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-control border-2 border-dashed border-line-strong text-xs font-bold text-ink-muted disabled:cursor-default"
    >
      Item
    </button>
  );
}
