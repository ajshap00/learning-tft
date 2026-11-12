"use client";

import { useState, type ReactNode } from "react";
import { AugmentIcon, ChevronsUpIcon, RerollIcon, SwordsIcon } from "@/components/game/icons";
import { CoinIcon } from "@/components/lesson/icons";
import rules from "@/data/rules.json";
import { KINDS, SITUATIONS, augmentRoundList, cardFor, fitOf, type AugmentKind, type Fit, type SituationId } from "@/lib/lessons/augment-choice";
import { Stage } from "./Stage";

const ICONS: Record<AugmentKind, ReactNode> = {
  economy: <CoinIcon size={26} />,
  combat: <SwordsIcon size={26} />,
  plan: <ChevronsUpIcon size={26} />,
};
const FIT_TONE: Record<Fit, string> = { best: "text-correct", okay: "text-accent", poor: "text-retry" };
const FIT_RING: Record<Fit, string> = { best: "ring-correct", okay: "ring-accent", poor: "ring-retry" };

/**
 * The choose-one-of-three moment: one card per kind of augment the lesson
 * names (economy, combat, plan) with a generic glyph and plain words, a
 * reroll under each card, a made-up situation to switch between, and a
 * verdict on the picked card's fit. A small strip shows the augment rounds
 * from data/rules.json. No real augment names.
 */
export function AugmentChoice({ alt }: { alt: string }) {
  const [situation, setSituation] = useState<SituationId>("low");
  const [rerolls, setRerolls] = useState<Record<AugmentKind, number>>({ economy: 0, combat: 0, plan: 0 });
  const [picked, setPicked] = useState<AugmentKind | null>(null);
  const rounds = augmentRoundList(rules.augmentRounds);
  const now = SITUATIONS.find((s) => s.id === situation)!;
  const pickedCard = picked ? cardFor(picked, rerolls[picked]) : null;
  const fit = pickedCard ? fitOf(situation, pickedCard) : null;

  return (
    <Stage
      alt={alt}
      picture
      caption={fit && pickedCard ? <span className={`font-bold ${FIT_TONE[fit.fit]}`}>{fit.text}</span> : <>{now.text} Pick the augment that fits.</>}
      controls={
        <div role="group" aria-label="Your situation" className="grid w-full grid-cols-3 gap-2">
          {SITUATIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === situation}
              onClick={() => {
                setSituation(s.id);
                setPicked(null);
              }}
              className={`min-h-12 cursor-pointer rounded-control px-2 py-1 text-sm font-bold leading-tight transition-[background-color,transform] duration-150 ${
                s.id === situation ? "-translate-y-0.5 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      }
    >
      {rounds.length > 0 && (
        <p className="m-0 mb-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
          <span className="font-bold">Augment picks at</span>
          {rounds.map((r) => (
            <span key={r} className="inline-flex items-center gap-1 rounded-full bg-game-navy px-2 py-0.5 font-bold text-accent tabular">
              <AugmentIcon size={12} />
              {r}
            </span>
          ))}
        </p>
      )}
      <div className="rounded-control bg-game-deep/70 p-3">
        <p className="m-0 rounded-sm bg-game-navy px-3 py-2 text-sm">
          <span className="text-xs font-bold text-ink-muted">Example situation · </span>
          {now.text}
        </p>
        <p className="mt-3 mb-2 text-center text-sm font-bold text-game-trim">Choose one</p>
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0" aria-label="Three augments to choose from">
          {KINDS.map((kind) => {
            const card = cardFor(kind, rerolls[kind]);
            const on = picked === kind;
            const cardFit = on && fit ? fit.fit : null;
            return (
              <li key={kind} className="flex min-w-0 flex-col items-center gap-2">
                <button
                  key={`${kind}-${rerolls[kind]}`}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${card.title} augment: ${card.text}${on ? ". Picked" : ". Pick"}`}
                  onClick={() => setPicked(kind)}
                  className={`flex min-h-44 w-full animate-flip-in cursor-pointer flex-col items-center gap-2 rounded-control border border-game-trim/40 game-panel px-1.5 py-3 text-center transition-transform duration-150 hover:-translate-y-0.5 ${
                    cardFit ? `-translate-y-1 ring-2 ${FIT_RING[cardFit]}` : ""
                  }`}
                >
                  <span className="flex size-11 items-center justify-center rounded-full bg-game-deep text-accent ring-1 ring-game-trim/60">{ICONS[kind]}</span>
                  <span className="text-sm font-extrabold">{card.title}</span>
                  <span className="text-xs leading-snug text-ink-muted">{card.text}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRerolls({ ...rerolls, [kind]: rerolls[kind] + 1 });
                    if (picked === kind) setPicked(null);
                  }}
                  aria-label={`Reroll the ${card.title.toLowerCase()} card`}
                  className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-game-navy text-ink-muted ring-1 ring-game-trim/40 transition-colors duration-150 hover:text-ink"
                >
                  <RerollIcon size={18} />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 mb-0 text-xs text-ink-muted">Kinds only, no real augments. Here a reroll swaps a card for another example of its kind.</p>
      </div>
    </Stage>
  );
}
