"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ItemArt, ItemFrame, ItemIcon } from "@/components/game/ItemIcon";
import { COST_FILL, UnitPortrait } from "@/components/game/UnitPortrait";
import { DragGhost, useDrag } from "@/components/game/useDrag";
import { ArrowRightIcon } from "@/components/lesson/icons";
import type { HeroRoundView } from "@/lib/hero-rounds/load";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { gradeBuild, pairKey, proBuild, type HeroBuild, type HeroRoundUnit, type HeroTier } from "@/lib/hero-rounds/types";
import { componentShortName, type ItemView } from "@/lib/sets/catalog";

/** An item made in this round: its two components and the unit it went to (null while in the tray). */
type Built = { key: number; id: string; parts: [string, string]; on: string | null };
type Pick = { kind: "part"; id: string } | { kind: "item"; key: number };

/** How each grade reads: its word and colour. */
const VERDICT: Record<HeroTier, { word: string; text: string }> = {
  great: { word: "Great build", text: "text-correct" },
  good: { word: "Good build", text: "text-sky" },
  weak: { word: "Weak build", text: "text-retry" },
  oops: { word: "Oops", text: "text-primary" },
};

/** Each job's short label: "Hecarim · Tank". */
const JOB: Record<HeroRoundUnit["job"], string> = { tank: "Tank", carry: "Carry" };

/** A six-sided space, point up, like the board's spaces. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";
/** Board rows: tanks in front (the enemy side, at the top), carries behind. */
const ROW_JOBS = ["tank", "carry"] as const;
const ROWS = ROW_JOBS.length;
const ROWS_TALL = 1 + (ROWS - 1) * 0.75;

/** A component or item picture with no card of its own (it sits inside a button). */
function Art({ item, size }: { item: ItemView; size: number }) {
  return (
    <span className="relative inline-flex shrink-0 rounded-md">
      <ItemArt src={item.imageUrl} size={size} className="rounded-md" />
      <ItemFrame category={item.category} unframed={item.unframedIcon} />
    </span>
  );
}

/** A unit's item slot, empty or filled: the item picture's own size (px). */
const SLOT = 36;

/** A tap on an item picture opens its card; it must not also count as a tap on the unit under it. */
const keepTap = (event: MouseEvent) => event.stopPropagation();

/**
 * The hero's "Build your items" round: a small board (enemy side at the top)
 * with a carry and a tank (the tank already holds an item whose clue sits
 * under the board), four components to combine into two items and hand out,
 * one per unit. Drag a component onto another (the line above the tray names
 * what they make while over it), or tap one then the other; drag or tap an
 * item onto a unit, on the board or in the list. Every step works with taps
 * and the keyboard. An item can be pulled back apart until the build is
 * checked; then the result takes the place of the list and tray: the grade,
 * one line on why and the pro pick as item pictures on the units. Everything
 * comes from the round's data file (data/hero-rounds); nothing is saved.
 */
export function HeroItems({ view }: { view: HeroRoundView }) {
  const { round, units, items, combos } = view;
  const root = useRef<HTMLElement>(null);
  const verdictRef = useRef<HTMLParagraphElement>(null);
  const [built, setBuilt] = useState<Built[]>([]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [result, setResult] = useState<HeroBuild | null>(null);
  // Where focus goes after the region below the board swaps: the verdict, or the first component.
  const focusTo = useRef<"verdict" | "tray" | null>(null);
  const nextKey = useRef(1);

  useEffect(() => {
    if (focusTo.current === "verdict") verdictRef.current?.focus();
    if (focusTo.current === "tray") root.current?.querySelector<HTMLElement>('[data-drop^="part="]')?.focus();
    focusTo.current = null;
  }, [result]);

  const used = new Set(built.flatMap((b) => b.parts));
  const loose = round.components.filter((c) => !used.has(c));
  const tray = built.filter((b) => b.on === null);
  const allPlaced = built.length * 2 === round.components.length && tray.length === 0;
  const pro = proBuild(round);
  const locked = result !== null;
  const name = (id: string) => items[id]?.name ?? id;
  const short = (id: string) => componentShortName(name(id));
  const unitName = (id: string) => units[id]?.name ?? id;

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
    focusTo.current = "verdict";
  }

  function reset() {
    const wasChecked = result !== null;
    setBuilt([]);
    setPick(null);
    setResult(null);
    if (wasChecked) focusTo.current = "tray";
  }

  // The combination a drag or a picked component would make, named while over its partner.
  const overPart = drag?.over?.startsWith("part=") ? drag.over.slice(5) : null;
  const pickedPart = drag?.source.kind === "part" ? drag.source.id : pick?.kind === "part" ? pick.id : null;
  const partner = drag ? overPart : peek;
  const preview = pickedPart && partner && partner !== pickedPart ? combos[pairKey(pickedPart, partner)] : undefined;
  const overUnit = drag?.source.kind === "item" && drag.over?.startsWith("unit=") ? drag.over.slice(5) : null;
  const pickedItem = pick?.kind === "item" ? built.find((b) => b.key === pick.key) : undefined;
  const given = (unit: string) => built.find((x) => x.on === unit);

  // The step hint: what to do next, or what the pair under the pointer makes. Plain words for the announcer.
  const hint: { text: string; strong?: string; line?: string } = preview
    ? { text: "", strong: `${short(pickedPart!)} + ${short(partner!)} = ${name(preview)}`, line: round.itemLines[preview] }
    : pickedPart
      ? { text: `${name(pickedPart)} picked. Now the component to combine it with.` }
      : pickedItem
        ? { text: "Now the unit to give ", strong: name(pickedItem.id), line: round.itemLines[pickedItem.id] }
        : allPlaced
          ? { text: `Ready: ${round.units.map((u) => `${name(given(u.unit)?.id ?? "")} on ${unitName(u.unit)}`).join(", ")}.` }
          : loose.length > 0
            ? { text: "Drag a component onto another, or tap two." }
            : { text: "Drag each item onto a unit, or tap it, then the unit." };
  const said = (x: typeof hint) => `${x.text}${x.strong ?? ""}${pickedItem && !preview ? " to" : ""}${x.line ? `: ${x.line}` : ""}`;

  const verdict = result ? VERDICT[result.tier] : null;
  // The board, cropped to the units: one row per job, one free space either side of the widest row.
  const cols = Math.max(...ROW_JOBS.map((job) => round.units.filter((u) => u.job === job).length)) + 2;
  const w = 100 / (cols + 0.5);
  const h = 100 / ROWS_TALL;
  const mid = Math.floor((cols - 1) / 2);
  const spaces = ROW_JOBS.flatMap((job, row) =>
    round.units.filter((u) => u.job === job).map((u, k, list) => ({ u, row, col: Math.min(cols - 1, Math.max(0, mid + k - Math.floor((list.length - 1) / 2))) })),
  );
  const clues = round.units.flatMap((u) => u.holds.filter((x) => x.clue).map((x) => ({ item: x.item, clue: x.clue as string })));

  return (
    <section ref={root} aria-labelledby="hero-items-title" className="rounded-card bg-surface p-5 text-left shadow-lift sm:p-6">
      <p className="m-0 text-sm font-bold text-ink-muted">
        Try a round <span aria-hidden="true">·</span> Items
      </p>
      <h2 id="hero-items-title" className="mt-1 text-xl leading-snug font-extrabold sm:text-2xl">
        {round.title}
      </h2>

      {/* Which way the board faces: the enemy is across the top edge. */}
      <p aria-hidden="true" className="m-0 mx-auto mt-3 flex max-w-[20rem] items-center gap-2 text-xs font-bold tracking-wider text-ink-muted uppercase">
        <span className="h-px flex-1 border-t border-dashed border-line-strong" />
        Enemy side
        <span className="h-px flex-1 border-t border-dashed border-line-strong" />
      </p>

      {/* The board: the units and every item they hold, as pictures (tap an item for its card). The list below says it in words. */}
      <div aria-hidden="true" className="relative mx-auto mt-1.5 w-full max-w-[20rem]" style={{ aspectRatio: `${cols + 0.5} / ${1.1547 * ROWS_TALL}` }}>
        {Array.from({ length: ROWS * cols }, (_, i) => {
          const row = Math.floor(i / cols);
          const col = i % cols;
          const u = spaces.find((x) => x.row === row && x.col === col)?.u;
          const unit = u ? units[u.unit] : undefined;
          const mine = u ? given(u.unit) : undefined;
          const held = u ? [...u.holds.map((x) => x.item), ...(mine ? [mine.id] : [])] : [];
          const lit = Boolean(u) && !locked && (overUnit === u?.unit || Boolean(pickedItem));
          return (
            <div
              key={i}
              data-drop={u && !locked ? `unit=${u.unit}` : undefined}
              onClick={u ? () => tapUnit(u.unit) : undefined}
              className={`absolute ${u && !locked ? "cursor-pointer" : ""}`}
              style={{ left: `${(col + (row % 2 ? 0.5 : 0)) * w}%`, top: `${row * h * 0.75}%`, width: `${w}%`, height: `${h}%` }}
            >
              <div
                style={{ clipPath: HEX }}
                className={`absolute inset-[3%] transition-colors duration-fast ${
                  unit ? (lit ? "bg-accent" : (COST_FILL[unit.cost] ?? "bg-cost-1")) : row === 0 ? "bg-raised/45" : "bg-raised/70"
                }`}
              />
              {unit && (
                <>
                  <div style={{ clipPath: HEX }} className="absolute inset-[8%]">
                    <UnitPortrait unit={unit} sizes="96px" card={false} className="absolute inset-0" />
                  </div>
                  <div className="absolute inset-x-0 bottom-[12%] flex justify-center gap-0.5" onClick={keepTap}>
                    {held.map((id, k) =>
                      items[id] ? (
                        <span key={`${id}-${k}`} className={`flex rounded-md ring-2 ring-paper ${mine && k === held.length - 1 ? "animate-pop" : ""}`}>
                          <ItemIcon item={items[id]} size={22} />
                        </span>
                      ) : null,
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {clues.length > 0 && (
        <p className="m-0 mt-2 flex flex-wrap justify-center gap-1.5">
          {clues.map((c) => (
            <span key={c.item} className="rounded-md bg-accent-tint px-2 py-0.5 text-sm leading-snug font-bold whitespace-nowrap text-accent">
              {c.clue}
            </span>
          ))}
        </p>
      )}

      {/* One announcer for the whole round, always mounted: the step hint while building, the grade and why once checked. */}
      <p aria-live="polite" className="sr-only">
        {result ? `${verdict?.word}. ${result.reason}` : said(hint)}
      </p>

      {/* Below the board: the build (units, hint, tray, check) or, once checked, the result in its place. Same height either way. */}
      <div className="mt-3 min-h-[19.25rem]">
        {!result ? (
          <>
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {round.units.map((u) => {
                const mine = given(u.unit);
                return (
                  <li
                    key={u.unit}
                    data-drop={`unit=${u.unit}`}
                    className={`flex min-h-14 min-w-0 items-center gap-2 rounded-control bg-raised/60 py-1 pr-1 pl-2 ring-2 transition-[box-shadow,background-color] duration-fast ${
                      overUnit === u.unit ? "bg-raised ring-accent" : pickedItem ? "ring-accent/50" : "ring-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => tapUnit(u.unit)}
                      aria-label={`${unitName(u.unit)}, your ${JOB[u.job].toLowerCase()}${u.holds.length ? `, holds ${u.holds.map((x) => name(x.item)).join(" and ")}` : ""}${pickedItem ? `: give ${name(pickedItem.id)}` : ""}`}
                      className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center rounded-control px-1 text-left text-base leading-tight font-bold whitespace-nowrap"
                    >
                      {unitName(u.unit)}
                      <span className="font-normal text-ink-muted">&nbsp;· {JOB[u.job]}</span>
                    </button>
                    {mine ? (
                      <ItemChip b={mine} item={items[mine.id]} line={round.itemLines[mine.id]} picked={pick?.kind === "item" && pick.key === mine.key} bind={bind} onTap={tapItem} onSplit={split} compact />
                    ) : (
                      // The empty slot is exactly an item's size (SLOT), so a placed item fills it with no box around it.
                      <button
                        type="button"
                        onClick={() => tapUnit(u.unit)}
                        aria-label={`Open item slot on ${unitName(u.unit)}`}
                        className="flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-control pr-2 text-xs font-bold text-ink-muted"
                      >
                        <span aria-hidden="true" style={{ width: SLOT, height: SLOT }} className="shrink-0 rounded-md border-2 border-dashed border-line-strong" />
                        <span aria-hidden="true" className="hidden min-[480px]:block">
                          Item slot
                        </span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p aria-hidden="true" className="m-0 mt-2.5 min-h-[2.75rem] text-sm leading-snug text-ink-muted sm:text-base">
              {hint.text}
              {hint.strong && <span className="font-bold whitespace-nowrap text-ink">{hint.strong}</span>}
              {pickedItem && !preview && " to"}
              {hint.line && <span> · {hint.line}</span>}
            </p>
            {/* The tray: components still loose, and made items not yet given out. */}
            {/* Once every item is on a unit the tray is empty: a dashed outline with a short line, not a blank black box. */}
            <div
              className={`mt-1 flex min-h-[4.5rem] flex-wrap items-center gap-1.5 rounded-control p-2 ${
                loose.length === 0 && tray.length === 0 ? "justify-center border border-dashed border-line" : "bg-sunken"
              }`}
            >
              {loose.length === 0 && tray.length === 0 && <span className="text-sm text-ink-muted">Every item is on a unit.</span>}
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
                    className={`flex min-h-14 w-16 cursor-grab touch-none flex-col items-center gap-1 rounded-control px-1 py-1.5 text-xs font-bold transition-[translate,background-color,box-shadow] duration-fast ease-snap active:cursor-grabbing ${
                      picked ? "-translate-y-1 bg-raised ring-2 ring-accent" : partnerHere ? "bg-raised ring-2 ring-accent/60" : "bg-surface hover:-translate-y-0.5 hover:bg-raised"
                    } ${drag?.source.kind === "part" && drag.source.id === id ? "opacity-40" : ""}`}
                  >
                    {items[id] && <Art item={items[id]} size={32} />}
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
          <div className="animate-rise">
            {verdict && (
              <p ref={verdictRef} tabIndex={-1} className={`m-0 text-xl leading-tight font-extrabold outline-none ${verdict.text}`}>
                {verdict.word}
              </p>
            )}
            <p className="m-0 mt-1.5 text-sm leading-snug sm:text-base">{result.reason}</p>
            {pro?.place && (
              <div className="mt-3 rounded-control bg-raised/60 px-3 py-2.5">
                <p className="m-0 text-sm font-bold text-accent">{result.tier === "great" ? "That's the pro pick" : "Pro pick"}</p>
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
                  {round.units.map((u) => {
                    const id = pro.place?.[u.unit];
                    const unit = units[u.unit];
                    if (!id || !items[id] || !unit) return null;
                    return (
                      <li key={u.unit} className="flex items-center gap-2">
                        <span aria-hidden="true" style={{ clipPath: HEX }} className={`relative size-11 shrink-0 ${COST_FILL[unit.cost] ?? "bg-cost-1"}`}>
                          <span style={{ clipPath: HEX }} className="absolute inset-[7%]">
                            <UnitPortrait unit={unit} sizes="44px" quality={75} card={false} className="absolute inset-0" />
                          </span>
                        </span>
                        <span className="text-base leading-tight font-bold whitespace-nowrap">
                          {unit.name}
                          <span className="sr-only">: {name(id)}</span>
                        </span>
                        <ItemIcon item={items[id]} size={30} focusable />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <p className="m-0 mt-2 flex flex-wrap items-center gap-x-5">
              <button type="button" onClick={reset} className="inline-flex min-h-12 cursor-pointer items-center text-base font-bold text-ink-muted underline underline-offset-4 hover:text-ink">
                Try again
              </button>
              <Link href={LESSONS_HREF} className="group inline-flex min-h-12 items-center gap-1.5 text-base font-bold text-primary underline underline-offset-4 hover:text-ink">
                Try a full lesson
                <ArrowRightIcon size={18} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </p>
          </div>
        )}
      </div>

      <DragGhost at={drag}>{drag && <Art item={items[drag.source.kind === "part" ? drag.source.id : (built.find((b) => drag.source.kind === "item" && b.key === drag.source.key)?.id ?? "")]} size={44} />}</DragGhost>
    </section>
  );
}

type BindFn = ReturnType<typeof useDrag<Pick>>["bind"];

/**
 * A made item: drag it or tap it to pick it up; "Undo" pulls it back into its
 * two components. `compact` (in a unit's slot) is the bare picture at the
 * slot's size, named by its tooltip, its label and the hint line (the row has
 * no room for the name beside the unit's).
 */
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
}) {
  const nameText = item?.name ?? b.id;
  if (compact) {
    // In a unit's slot: no box of its own. The picture fills the slot (SLOT) and takes the yellow ring when picked up.
    return (
      <span className={`inline-flex min-w-0 shrink-0 animate-pop items-center ${dim ? "opacity-40" : ""}`}>
        <button
          type="button"
          {...bind({ kind: "item", key: b.key })}
          onClick={() => onTap(b.key)}
          aria-pressed={picked}
          aria-label={line ? `${nameText}: ${line}` : nameText}
          title={nameText}
          className="flex min-h-12 shrink-0 cursor-grab touch-none items-center rounded-control active:cursor-grabbing"
        >
          {item && (
            <span className={`inline-flex rounded-md ring-2 transition-[box-shadow,translate] duration-fast ${picked ? "-translate-y-1 ring-accent" : "ring-transparent"}`}>
              <Art item={item} size={SLOT} />
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onSplit(b.key)}
          aria-label={`Pull ${nameText} apart`}
          className="inline-flex min-h-12 shrink-0 cursor-pointer items-center rounded-control px-2 text-xs font-bold text-ink-muted underline underline-offset-2 hover:bg-raised hover:text-ink"
        >
          Undo
        </button>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex min-w-0 shrink-0 animate-pop items-center rounded-control bg-surface ring-2 transition-[box-shadow,translate] duration-fast ${picked ? "-translate-y-1 ring-accent" : "ring-line-strong/60"} ${dim ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        {...bind({ kind: "item", key: b.key })}
        onClick={() => onTap(b.key)}
        aria-pressed={picked}
        aria-label={line ? `${nameText}: ${line}` : nameText}
        title={nameText}
        className="flex min-h-12 min-w-0 cursor-grab touch-none items-center gap-2 rounded-control py-1 pr-1 pl-1.5 text-left active:cursor-grabbing"
      >
        {item && <Art item={item} size={32} />}
        <span className="text-sm leading-tight font-bold whitespace-nowrap">{nameText}</span>
      </button>
      <button
        type="button"
        onClick={() => onSplit(b.key)}
        aria-label={`Pull ${nameText} apart`}
        className="inline-flex min-h-12 shrink-0 cursor-pointer items-center rounded-control px-2 text-xs font-bold text-ink-muted underline underline-offset-2 hover:bg-raised hover:text-ink"
      >
        Undo
      </button>
    </span>
  );
}
