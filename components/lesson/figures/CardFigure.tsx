"use client";

import { PictureLabel } from "@/components/lesson/visuals/Stage";
import type { FigureView } from "@/lib/lessons/figure-resolve";
import { AugmentsFigure, ChecklistFigure, HealthFigure, StagesFigure } from "./GameFigures";
import { BoardFigure, ItemsFigure, RecipeFigure, TraitFigure } from "./ItemFigures";
import { GoldFigure, LevelFigure, OddsFigure, StreakFigure } from "./EconomyFigures";
import { BenchFigure, ShopFigure, StarupFigure, UnitsFigure } from "./UnitFigures";

/**
 * The small picture on a reading card (docs/lesson-content.md "Card
 * figures"), drawn from the plain props lib/lessons/figure-resolve worked out
 * on the server. Game pictures carry the "Picture of the game" label and sit
 * on the game's dark ground (the board on the arena); a checklist is the
 * site's own tile and has no label. The drawing is decoration for sighted
 * readers: its words are the alt text, read out instead. Server component;
 * only the game parts it uses (portraits, the board, the shop) ship code.
 */
export function CardFigure({ view }: { view: FigureView }) {
  const game = view.kind !== "checklist";
  return (
    <figure className="m-0 min-w-0 animate-rise [animation-delay:80ms]">
      {view.label && <PictureLabel text={view.label} />}
      <div aria-hidden="true" className={game ? `rounded-control p-3 sm:p-4 ${view.kind === "board" ? "arena" : "bg-game-deep/70"}` : "rounded-control bg-sunken p-3 sm:p-4"}>
        <Body view={view} />
      </div>
      <figcaption className="sr-only">{view.alt}</figcaption>
    </figure>
  );
}

function Body({ view }: { view: FigureView }) {
  switch (view.kind) {
    case "units":
      return <UnitsFigure view={view} />;
    case "starup":
      return <StarupFigure view={view} />;
    case "bench":
      return <BenchFigure view={view} />;
    case "shop":
      return <ShopFigure view={view} />;
    case "trait":
      return <TraitFigure view={view} />;
    case "recipe":
      return <RecipeFigure view={view} />;
    case "items":
      return <ItemsFigure view={view} />;
    case "board":
      return <BoardFigure view={view} />;
    case "stages":
      return <StagesFigure view={view} />;
    case "gold":
      return <GoldFigure view={view} />;
    case "level":
      return <LevelFigure view={view} />;
    case "odds":
      return <OddsFigure view={view} />;
    case "streak":
      return <StreakFigure view={view} />;
    case "health":
      return <HealthFigure view={view} />;
    case "augments":
      return <AugmentsFigure view={view} />;
    case "checklist":
      return <ChecklistFigure view={view} />;
  }
}
