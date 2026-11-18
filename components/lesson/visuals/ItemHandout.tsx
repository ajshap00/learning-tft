"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { flipFrom } from "@/components/game/motion";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import { boardLabel } from "@/lib/lessons/example-boards";
import { give, handoutItems, handoutTeam, summarise, verdictFor, type Handout, type HandoutRole, type Verdict } from "@/lib/lessons/item-handout";
import { Scene, Stage, StageButton, type Verdict as Tone } from "./Stage";
import { pickLook } from "./Switches";
import { focusRegion } from "@/lib/lessons/focus-regions";

const ROLE_WORDS: Record<HandoutRole, string> = { carry: "Carry", tank: "Main tank", other: "Other" };
const KIND_WORDS = { offensive: "Damage", defensive: "Defensive" } as const;
/** A unit that is already full is a "not this one", like a poor fit. */
const TONE: Record<Verdict["tone"], Tone> = {
  good: "good",
  okay: "okay",
  poor: "poor",
  full: "poor",
};

/**
 * A recommended board on the spaces our positioning rules give it (its carry, its main tank and the
 * others) and a bench of the finished items its carry and tank really hold:
 * all damage items for the carry, all defensive for the tank. Pick an item,
 * then a unit, to hand it out: each hand-out gets a short verdict, a unit
 * holds at most the rules' item limit, and a running count compares items
 * stacked on the carry and tank with items spread on the others. Handing
 * them out as the board does is the right answer.
 */
export function ItemHandout({ alt, board }: { alt: string; board: ExampleBoard | null }) {
  const [handout, setHandout] = useState<Handout>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** The item just handed out: where it was on the bench, and the slot it went to, so it can fly there. */
  const flight = useRef<{ from: DOMRect; to: string } | null>(null);
  useLayoutEffect(() => {
    const f = flight.current;
    flight.current = null;
    const slot = f ? rootRef.current?.querySelector<HTMLElement>(`[data-held="${f.to}"]`) : null;
    if (f && slot) flipFrom(slot, f.from, "item-handout");
  }, [handout]);
  const team = board ? handoutTeam(board) : null;
  const items = board ? handoutItems(board) : [];
  const cap = rules.itemsPerUnit;

  if (!team || items.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">This set&apos;s units or item stats are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }

  const given = new Set(Object.values(handout).flat());
  const pickedEntry = items.find((i) => i.key === picked) ?? null;
  const pickedItem = pickedEntry?.item ?? null;
  const sum = summarise(handout, team, items);
  const itemsOf = (unitId: string) => (handout[unitId] ?? []).flatMap((key) => items.filter((i) => i.key === key).map((i) => i.item));

  function handTo(unitId: string) {
    if (!pickedItem) return;
    const member = team!.find((m) => m.unit.id === unitId)!;
    const held = handout[unitId]?.length ?? 0;
    const v = verdictFor(pickedItem, member, held, cap);
    setVerdict(v);
    if (v.tone === "full") return;
    const icon = rootRef.current?.querySelector<HTMLElement>(`[data-bench-item="${pickedEntry!.key}"]`);
    if (icon) flight.current = { from: icon.getBoundingClientRect(), to: `${unitId}-${held}` };
    setHandout(give(handout, pickedEntry!.key, unitId, cap));
    setPicked(null);
  }

  function reset() {
    setHandout({});
    setPicked(null);
    setVerdict(null);
  }

  const allGiven = sum.given === items.length;
  let caption = <>Pick an item from the bench, then the unit to give it to.</>;
  if (pickedItem && !verdict) caption = <>Now pick a unit for {pickedItem.name}.</>;
  else if (verdict)
    caption = (
      <>
        <span className="font-bold">{verdict.text}</span>
        {allGiven && (
          <span className="mt-1 block">
            All handed out: {sum.stacked} on your carry and main tank, {sum.spread} spread on others. {sum.stacked > sum.spread ? "Stacked items add up." : "Stack more on your carry and tank next time."}
          </span>
        )}
        {!allGiven && pickedItem && <span className="mt-1 block">Now pick a unit for {pickedItem.name}.</span>}
      </>
    );

  const pieces: HexPiece[] = team.map((m) => ({
    row: m.row,
    col: m.col,
    unit: { ...m.unit, stars: m.stars, items: itemsOf(m.unit.id) },
    card: <UnitInfo unit={m.unit} />,
    marked: Boolean(pickedItem),
  }));

  return (
    <Stage
      alt={alt}
      picture={boardLabel(board)}
      caption={caption}
      verdict={verdict ? TONE[verdict.tone] : null}
      controls={
        sum.given > 0 || picked ? (
          <StageButton tone="quiet" onClick={reset}>
            Start again
          </StageButton>
        ) : undefined
      }
    >
      <div ref={rootRef}>
      <Scene ground="arena" region="board">
        <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
        <HexBoard
          className="mx-auto mt-3 max-w-md"
          pieces={pieces}
          label={`Your board: ${team.map((m) => `${m.unit.name} (${ROLE_WORDS[m.role].toLowerCase()})`).join(", ")}.`}
        />
      </Scene>

      <div {...focusRegion("items")} className="mt-4 rounded-control">
        <h3 className="text-small font-bold text-ink-muted">Item bench</h3>
        <ul className="mt-2 flex list-none flex-wrap gap-2 p-0" aria-label="Finished items to hand out">
          {items.map(({ key, item }) => {
            const used = given.has(key);
            const on = picked === key;
            return (
              <li key={key} className="w-[4.5rem]">
                <button
                  type="button"
                  disabled={used}
                  aria-pressed={on}
                  aria-label={`${item.name}: ${item.statKind ? KIND_WORDS[item.statKind].toLowerCase() : ""} item, gives ${item.statWords?.join(", ")}. ${used ? "Handed out" : on ? "Picked up" : "Pick up"}`}
                  onClick={() => {
                    setPicked(on ? null : key);
                    setVerdict(null);
                  }}
                  className={`flex w-full flex-col items-center gap-1 p-1.5 disabled:cursor-default disabled:opacity-30 ${pickLook(on)} ${on ? "-translate-y-1" : ""}`}
                >
                  <span data-bench-item={key} className="flex">
                    <ItemIcon item={item} size={40} className="rounded-md ring-1 ring-game-trim/50" />
                  </span>
                  <span className={`text-xs leading-tight font-bold ${item.statKind === "defensive" ? "text-ink-muted" : "text-ink"}`}>
                    {item.statKind ? KIND_WORDS[item.statKind] : "Item"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div {...focusRegion("units")} className="mt-4 rounded-control">
        <h3 className="text-small font-bold text-ink-muted">Give it to</h3>
        <div role="group" aria-label="Units on your board" className="mt-2 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          {team.map((m) => {
            const held = itemsOf(m.unit.id);
            return (
              <button
                key={m.unit.id}
                type="button"
                disabled={!pickedItem}
                onClick={() => handTo(m.unit.id)}
                aria-label={`${m.unit.name}, ${ROLE_WORDS[m.role].toLowerCase()}, holds ${held.length} of ${cap} items${held.length ? `: ${held.map((i) => i.name).join(", ")}` : ""}.${pickedItem ? ` Give ${pickedItem.name}.` : ""}`}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-control px-2.5 py-1.5 text-left transition-[background-color,box-shadow] duration-fast disabled:cursor-default ${
                  pickedItem ? "bg-raised ring-2 ring-accent/60 hover:ring-accent" : "bg-sunken"
                }`}
              >
                <UnitPortrait unit={m.unit} sizes="80px" edge className="size-10 shrink-0 rounded-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-bold">{m.unit.name}</span>
                  <span className="block text-xs text-ink-muted">{ROLE_WORDS[m.role]}</span>
                </span>
                <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                  {Array.from({ length: cap }, (_, i) =>
                    held[i]?.imageUrl ? (
                      <Image key={i} data-held={`${m.unit.id}-${i}`} src={held[i].imageUrl!} alt="" width={18} height={18} className="relative rounded-[3px] ring-1 ring-paper" />
                    ) : (
                      <span key={i} className="size-[18px] rounded-[3px] bg-game-deep ring-1 ring-game-slate" />
                    ),
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div {...focusRegion("count")} className="mt-4 rounded-control">
        <div className="grid grid-cols-2 gap-2 text-small" aria-label="Running count">
          <p className={`m-0 rounded-control px-3 py-2 ${sum.stacked >= sum.spread && sum.given > 0 ? "bg-correct-tint" : "bg-sunken"}`}>
            <span className="block text-xs text-ink-muted">Stacked on carry and tank</span>
            <span className="font-display text-xl tabular">{sum.stacked}</span>
          </p>
          <p className={`m-0 rounded-control px-3 py-2 ${sum.spread > sum.stacked ? "bg-retry-tint" : "bg-sunken"}`}>
            <span className="block text-xs text-ink-muted">Spread one each on others</span>
            <span className="font-display text-xl tabular">{sum.spread}</span>
          </p>
        </div>
        <p className="mt-2 mb-0 text-xs text-ink-muted">
          Matched to the unit&apos;s job: {sum.matched} of {sum.given}. A unit holds at most {cap} items.
        </p>
      </div>
      </div>
    </Stage>
  );
}
