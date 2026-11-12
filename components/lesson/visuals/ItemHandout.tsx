"use client";

import Image from "next/image";
import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import { give, handoutTeam, summarise, verdictFor, type Handout, type HandoutRole, type Verdict } from "@/lib/lessons/item-handout";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { Stage, StageButton } from "./Stage";

const ROLE_WORDS: Record<HandoutRole, string> = { carry: "Carry", tank: "Main tank", other: "Other" };
const KIND_WORDS = { offensive: "Damage", defensive: "Defensive" } as const;
const TONE: Record<Verdict["tone"], string> = {
  good: "text-correct",
  okay: "text-accent",
  poor: "text-retry",
  full: "text-primary",
};

/**
 * A small board with the lesson team (carry, main tank and a few others,
 * picked by range and cost) and a bench of finished items whose stats are
 * all damage or all defence. Pick an item, then a unit, to hand it out:
 * each hand-out gets a short verdict, a unit holds at most the rules' item
 * limit, and a running count compares items stacked on the carry and tank
 * with items spread on the others. A made-up example built from set data.
 */
export function ItemHandout({ alt, units, items }: { alt: string; units: UnitView[]; items: ItemView[] }) {
  const [handout, setHandout] = useState<Handout>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const team = handoutTeam(units);
  const cap = rules.itemsPerUnit;

  if (!team || items.length === 0) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s units or item stats are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }

  const given = new Set(Object.values(handout).flat());
  const pickedItem = items.find((i) => i.id === picked) ?? null;
  const sum = summarise(handout, team, items);
  const itemsOf = (unitId: string) => (handout[unitId] ?? []).map((id) => items.find((i) => i.id === id)!).filter(Boolean);

  function handTo(unitId: string) {
    if (!pickedItem) return;
    const member = team!.find((m) => m.unit.id === unitId)!;
    const held = handout[unitId]?.length ?? 0;
    const v = verdictFor(pickedItem, member, held, cap);
    setVerdict(v);
    if (v.tone === "full") return;
    setHandout(give(handout, pickedItem.id, unitId, cap));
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
        <span className={`font-bold ${TONE[verdict.tone]}`}>{verdict.text}</span>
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
    unit: { ...m.unit, stars: m.role === "other" ? 1 : 2, items: itemsOf(m.unit.id) },
    card: <UnitInfo unit={m.unit} />,
    marked: Boolean(pickedItem),
  }));

  return (
    <Stage
      alt={alt}
      picture
      caption={caption}
      controls={
        sum.given > 0 || picked ? (
          <StageButton tone="quiet" onClick={reset}>
            Start again
          </StageButton>
        ) : undefined
      }
    >
      <div className="arena rounded-control p-3">
        <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
        <HexBoard
          className="mx-auto mt-1 max-w-md"
          pieces={pieces}
          label={`Your board: ${team.map((m) => `${m.unit.name} (${ROLE_WORDS[m.role].toLowerCase()})`).join(", ")}.`}
        />
      </div>

      <h3 className="mt-4 text-base font-bold">Item bench</h3>
      <ul className="mt-2 flex list-none flex-wrap gap-2 p-0" aria-label="Finished items to hand out">
        {items.map((item) => {
          const used = given.has(item.id);
          const on = picked === item.id;
          return (
            <li key={item.id} className="w-[3.75rem]">
              <button
                type="button"
                disabled={used}
                aria-pressed={on}
                aria-label={`${item.name}: ${item.statKind ? KIND_WORDS[item.statKind].toLowerCase() : ""} item, gives ${item.statWords?.join(", ")}. ${used ? "Handed out" : on ? "Picked up" : "Pick up"}`}
                onClick={() => {
                  setPicked(on ? null : item.id);
                  setVerdict(null);
                }}
                className={`flex w-full cursor-pointer flex-col items-center gap-1 rounded-control p-1 transition-[transform,opacity,background-color] duration-150 disabled:cursor-default disabled:opacity-30 ${
                  on ? "-translate-y-0.5 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
                }`}
              >
                <ItemIcon item={item} size={40} className="rounded-md ring-1 ring-game-trim/50" />
                <span className={`text-[11px] font-bold leading-tight ${item.statKind === "defensive" ? "text-sky" : "text-retry"}`}>
                  {item.statKind ? KIND_WORDS[item.statKind] : "Item"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <h3 className="mt-4 text-base font-bold">Give it to</h3>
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
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 text-left transition-[background-color,box-shadow] duration-150 disabled:cursor-default ${
                pickedItem ? "bg-raised ring-2 ring-accent/60 hover:ring-accent" : "bg-sunken"
              }`}
            >
              <UnitPortrait unit={m.unit} sizes="80px" edge className="size-10 shrink-0 rounded-sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{m.unit.name}</span>
                <span className="block text-xs text-ink-muted">{ROLE_WORDS[m.role]}</span>
              </span>
              <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                {Array.from({ length: cap }, (_, i) =>
                  held[i]?.imageUrl ? (
                    <Image key={i} src={held[i].imageUrl!} alt="" width={18} height={18} className="animate-pop rounded-[3px] ring-1 ring-paper" />
                  ) : (
                    <span key={i} className="size-[18px] rounded-[3px] bg-game-deep ring-1 ring-game-slate" />
                  ),
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm" aria-label="Running count">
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
    </Stage>
  );
}
