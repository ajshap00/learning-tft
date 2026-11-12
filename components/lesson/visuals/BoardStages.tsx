"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import type { BoardStages as Stages, StageId } from "@/lib/lessons/board-stages";
import type { ItemView } from "@/lib/sets/catalog";
import { listWords } from "@/lib/quizzes/makers";
import { Stage } from "./Stage";

const STEPS: { id: StageId; name: string; when: string }[] = [
  { id: "early", name: "Early", when: "Stage 2" },
  { id: "mid", name: "Mid", when: "Stages 3–4" },
  { id: "late", name: "Late", when: "From stage 4" },
];

/**
 * One example board from this set shown at three points of a game (picked by
 * data in lib/lessons/board-stages.ts): units swapped in at each step are
 * outlined, the carry holds the same items throughout, and the traits it
 * switches on are listed. A made-up example built from set data.
 */
export function BoardStages({ alt, stages, items }: { alt: string; stages: Stages | null; items: ItemView[] }) {
  const [index, setIndex] = useState(0);
  if (!stages) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">This set&apos;s units are not downloaded yet, so there is no example board.</p>
      </Stage>
    );
  }
  const step = STEPS[index];
  const stage = stages.stages[index];
  const before = index > 0 ? stages.stages[index - 1] : null;
  const added = stage.pieces.filter((p) => p.added);
  const carry = stage.pieces.find((p) => p.unit.id === stage.carryId);
  const carryMoved = before && before.carryId !== stage.carryId;
  const pieces: HexPiece[] = stage.pieces.map((p) => ({
    row: p.row,
    col: p.col,
    marked: p.added,
    unit: { ...p.unit, stars: p.stars, items: p.unit.id === stage.carryId ? items : [] },
    card: <UnitInfo unit={p.unit} />,
  }));
  const names = (list: { name: string }[]) => listWords(list.map((u) => u.name));
  const own = stage.active.find((t) => t.id === stages.trait.id);

  let caption: ReactNode;
  if (step.id === "early") {
    caption = (
      <>
        <strong>Early:</strong> {stage.pieces.length} cheap units that share <strong>{stages.trait.name}</strong>, two of them upgraded to 2-star.
        {carry && <> {carry.unit.name} holds the first items for now.</>}
      </>
    );
  } else if (step.id === "mid") {
    caption = (
      <>
        <strong>Mid:</strong> {names(stage.removed)} {stage.removed.length === 1 ? "is" : "are"} swapped out for pricier units that share traits (outlined). The
        2-stars stay. {own ? `${stages.trait.name} stays on.` : ""}
      </>
    );
  } else {
    caption = (
      <>
        <strong>Late:</strong> expensive units finish the board (outlined), and the early units {names(stage.removed)} go.
        {carryMoved && carry && <> The items move to {carry.unit.name}, the new carry.</>}
      </>
    );
  }

  return (
    <Stage
      alt={alt}
      picture
      caption={caption}
      controls={
        <div role="group" aria-label="Point in the game" className="grid w-full grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-control px-2 py-1 transition-[background-color,transform] duration-150 ${
                i === index ? "-translate-y-0.5 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
              }`}
            >
              <span className="text-base font-extrabold">{s.name}</span>
              <span className="text-xs text-ink-muted">{s.when}</span>
            </button>
          ))}
        </div>
      }
    >
      <p className="mb-2 text-sm text-ink-muted">
        {step.name} game · {stage.pieces.length} units{added.length > 0 ? ` · ${added.length} new, outlined` : ""}
      </p>
      <div key={step.id} className="arena animate-rise rounded-control p-3 sm:p-4">
        <HexBoard
          pieces={pieces}
          label={`${step.name} game board: ${names(stage.pieces.map((p) => p.unit))}.${added.length ? ` New at this step: ${names(added.map((p) => p.unit))}.` : ""}`}
        />
      </div>
      <h3 className="mt-4 text-base font-bold text-ink-muted">Traits switched on</h3>
      <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
        {stage.active.map((t) => (
          <li key={t.id} className="inline-flex min-h-10 items-center gap-2 rounded-control bg-sunken px-3 text-base">
            {t.iconUrl && <Image src={t.iconUrl} alt="" width={20} height={20} className="size-5" />}
            <span className="font-bold">{t.name}</span>
            <span className="text-ink-muted tabular">
              {t.count}
              <span className="sr-only"> units</span>
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  );
}
