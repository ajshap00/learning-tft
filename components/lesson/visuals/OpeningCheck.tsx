"use client";

import { useState, type ReactNode } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { AugmentIcon, SwordsIcon } from "@/components/game/icons";
import { CoinIcon } from "@/components/lesson/icons";
import {
  CHECK_ORDER,
  CHECK_WORDS,
  PLAN_SETS_UP,
  PLAN_WORDS,
  openingBoard,
  openingVerdict,
  type OpeningCheck as Check,
  type OpeningPlan,
} from "@/lib/lessons/opening-check";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { Stage } from "./Stage";
import { Toggle } from "./Switches";

type AugmentCard = "economy" | "combat" | "item";
const AUGMENTS: {
  id: AugmentCard;
  name: string;
  text: string;
  icon: ReactNode;
}[] = [
  {
    id: "economy",
    name: "Economy",
    text: "Gold or experience",
    icon: <CoinIcon size={22} />,
  },
  {
    id: "combat",
    name: "Combat",
    text: "Your units fight harder",
    icon: <SwordsIcon size={22} />,
  },
  {
    id: "item",
    name: "Item",
    text: "Items or item parts",
    icon: <AugmentIcon size={22} />,
  },
];

const START: Check = {
  itemOnUpgrade: false,
  upgrades: true,
  strongAugment: false,
  scouted: false,
};

/**
 * A made-up opening drawn the way the game looks: a small board with the
 * lesson team's units (stars and an item change with the switches), item
 * parts on the bench, the three augment kinds as plain cards. Four switches
 * set the win-streak checklist; the picture answers "Play for wins" or
 * "Save and accept some losses" with the reason (lib/lessons/opening-check.ts)
 * and shows what each choice sets up. Study material, never live advice.
 */
export function OpeningCheck({ alt, units, item, parts }: { alt: string; units: UnitView[]; item: ItemView | null; parts: ItemView[] }) {
  const [check, setCheck] = useState<Check>(START);
  const verdict = openingVerdict(check);
  const board = openingBoard(units, check);
  const pieces: HexPiece[] = board.map((p) => ({
    row: p.row,
    col: p.col,
    unit: {
      ...p.unit,
      stars: p.stars,
      items: p.holdsItem && item ? [item] : [],
    },
    marked: p.holdsItem,
  }));
  // The item's two parts sit on the bench until it is built; one other part stays either way.
  const recipeIds = item?.recipe?.map((r) => r.id) ?? [];
  const recipeParts = parts.filter((p) => recipeIds.includes(p.id));
  const spare = parts.find((p) => !recipeIds.includes(p.id));
  const bench = [...(check.itemOnUpgrade ? [] : recipeParts), ...(spare ? [spare] : [])];
  const pickedAugment: AugmentCard = check.strongAugment ? "combat" : "economy";
  const describe = board
    .map((p) => `${p.unit.name}${p.stars === 2 ? " at 2 stars" : ""}${p.holdsItem && item ? ` holding ${item.name}` : ""}`)
    .join(", ");

  return (
    <Stage
      alt={alt}
      picture
      caption={
        <>
          <span className="font-bold">
            {PLAN_WORDS[verdict.plan]} ({verdict.met} of {CHECK_ORDER.length} ticked).
          </span>{" "}
          {verdict.reason}
        </>
      }
      controls={
        <div role="group" aria-label="Win-streak checklist" className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          {CHECK_ORDER.map((key) => (
            <Toggle key={key} on={check[key]} onFlip={() => setCheck((c) => ({ ...c, [key]: !c[key] }))}>
              {CHECK_WORDS[key]}
            </Toggle>
          ))}
        </div>
      }
    >
      <div className="rounded-control bg-game-deep/70 p-3">
        <p className="m-0 text-xs font-bold text-ink-muted">Your board in stage 2</p>
        <div className="mx-auto mt-1 max-w-sm">
          {pieces.length > 0 ? (
            <HexBoard pieces={pieces} label={`Your board: ${describe}.`} />
          ) : (
            <p className="text-sm text-ink-muted">This set&apos;s units are not downloaded yet.</p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="m-0 text-xs font-bold text-ink-muted">Item parts on the bench</p>
            <div className="mt-1 flex min-h-11 items-center gap-2">
              {bench.map((part) => (
                <ItemIcon key={part.id} item={part} size={36} focusable className="rounded-md ring-1 ring-game-trim/50" />
              ))}
            </div>
          </div>
          <div className="min-w-0 flex-1 basis-56">
            <p className="m-0 text-xs font-bold text-ink-muted">Augment you took</p>
            <ul className="mt-1 grid list-none grid-cols-3 gap-1.5 p-0">
              {AUGMENTS.map((a) => {
                const picked = a.id === pickedAugment;
                return (
                  <li
                    key={a.id}
                    className={`flex flex-col items-center gap-0.5 rounded-control px-1 py-2 text-center ring-1 transition-[background-color,opacity] duration-200 ${
                      picked ? "bg-game-navy-hi text-ink ring-2 ring-accent" : "bg-game-navy text-ink-muted opacity-70 ring-game-slate"
                    }`}
                  >
                    <span aria-hidden="true" className={picked ? "text-accent" : ""}>
                      {a.icon}
                    </span>
                    <span className="text-sm font-bold">{a.name}</span>
                    <span className="text-xs leading-tight">{a.text}</span>
                    {picked && <span className="sr-only">(you took this one)</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(["play-for-wins", "save"] as OpeningPlan[]).map((plan) => {
          const chosen = plan === verdict.plan;
          return (
            <div
              key={plan}
              className={`rounded-control p-3 transition-[background-color,opacity] duration-200 ${chosen ? "bg-raised ring-2 ring-accent" : "bg-sunken opacity-75"}`}
            >
              <p className="m-0 flex items-center gap-2 text-base font-bold">
                {PLAN_WORDS[plan]}
                {chosen && <span className="rounded-full bg-accent px-2 text-xs font-bold text-on-accent">fits this opening</span>}
              </p>
              <p className="mt-1 mb-0 text-sm">
                <span className="font-bold">Sets up:</span> {PLAN_SETS_UP[plan].gives}
              </p>
              <p className="mt-1 mb-0 text-sm text-ink-muted">
                <span className="font-bold">Costs:</span> {PLAN_SETS_UP[plan].costs}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 mb-0 text-xs text-ink-muted">A made-up opening to study between games, not advice for a game you are playing.</p>
    </Stage>
  );
}
