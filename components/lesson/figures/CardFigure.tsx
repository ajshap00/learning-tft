import type { FigureView } from "@/lib/lessons/figure-resolve";
import { EconomyCardFigure } from "./EconomyFigures";
import { GameCardFigure } from "./GameFigures";
import { ItemCardFigure } from "./ItemFigures";
import { UnitCardFigure } from "./UnitFigures";

/**
 * The small picture on a reading card (docs/lesson-content.md "Card
 * figures"), drawn from the plain props lib/lessons/figure-resolve worked out
 * on the server. A server component that only hands the figure to the
 * client file drawing its kind (four files of four kinds each), so a lesson
 * loads only the files its figures use and each gets only its plain props.
 */
export function CardFigure({ view }: { view: FigureView }) {
  switch (view.kind) {
    case "units":
    case "starup":
    case "bench":
    case "shop":
      return <UnitCardFigure view={view} />;
    case "trait":
    case "recipe":
    case "items":
    case "board":
      return <ItemCardFigure view={view} />;
    case "gold":
    case "level":
    case "odds":
    case "streak":
      return <EconomyCardFigure view={view} />;
    case "stages":
    case "health":
    case "augments":
    case "checklist":
      return <GameCardFigure view={view} />;
  }
}
