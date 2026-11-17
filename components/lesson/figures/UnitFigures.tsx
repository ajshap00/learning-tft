"use client";

import { GoldTab, LevelBox, ShopCard } from "@/components/game/ShopPanel";
import rules from "@/data/rules.json";
import { CoinIcon } from "@/components/lesson/icons";
import type { FigureShopUnit, FigureView } from "@/lib/lessons/figure-resolve";
import type { UnitView } from "@/lib/sets/catalog";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { Arrow, FaceTile, FigureFrame, Tag } from "./parts";

type View<K extends FigureView["kind"]> = Extract<FigureView, { kind: K }>;

/** Units in a row (or a few captioned rows side by side): faces in cost frames with a note under each. */
export function UnitsFigure({ view }: { view: View<"units"> }) {
  const captioned = view.rows.some((r) => r.caption);
  const rows = (
    <div className={`flex flex-wrap items-start justify-center ${captioned ? "gap-x-6 gap-y-3" : ""}`}>
      {view.rows.map((row, r) => (
        <div key={r} className="flex flex-col items-center gap-2">
          {row.caption && <Tag>{row.caption}</Tag>}
          <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-3">
            {row.units.map((unit, i) => (
              <FaceTile key={`${unit.face.name}-${i}`} unit={unit} size={row.units.length <= 2 ? "lg" : "md"} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  if (!view.note) return rows;
  return (
    <div className="flex flex-col items-center gap-2.5">
      {rows}
      <p className="m-0 max-w-xs text-center text-xs leading-snug text-ink-muted">{view.note}</p>
    </div>
  );
}

/** Three copies, then the upgraded unit. */
export function StarupFigure({ view }: { view: View<"starup"> }) {
  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3">
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex -space-x-2">
          {Array.from({ length: view.copies }, (_, i) => (
            <FaceTile key={i} unit={{ ...view.from, note: undefined }} size="sm" name={false} />
          ))}
        </div>
        <span className="text-xs leading-tight text-ink-muted">
          {view.copies} × {view.from.stars}-star{view.from.note ? ` · ${view.from.note}` : ""}
        </span>
      </div>
      <Arrow />
      <FaceTile unit={{ ...view.to, note: `${view.to.stars}-star${view.to.note ? ` · ${view.to.note}` : ""}` }} size="lg" />
    </div>
  );
}

/** The bench: nine slots, pairs bracketed; or one unit at each star level with what it sells for. */
export function BenchFigure({ view }: { view: View<"bench"> }) {
  if (view.show === "sell") {
    return (
      <div className="flex justify-center gap-4">
        {view.units.map((unit, i) => (
          <span key={unit.stars} className="flex flex-col items-center gap-2.5">
            <Tag>{unit.stars}-star</Tag>
            <FaceTile unit={unit} size="md" name={false} />
            <span className="flex items-center gap-1 text-small font-extrabold text-accent tabular">
              <CoinIcon size={13} />
              {view.values[i]}
            </span>
          </span>
        ))}
      </div>
    );
  }
  const inPair = (i: number) => view.pairs.some((pair) => pair.includes(i));
  return (
    <div>
      <Tag>Bench</Tag>
      <div className="mt-1.5 grid grid-cols-9 gap-1">
        {view.slots.map((unit, i) => (
          <span key={i} className={`relative aspect-square overflow-hidden rounded-game-sm game-well shadow-game-well ${inPair(i) ? "ring-2 ring-accent" : "ring-1 ring-ink/10"}`}>
            {unit && <UnitPortrait unit={unit.face} card={false} sizes="40px" quality={75} className="absolute inset-0.5 rounded-[2px]" />}
          </span>
        ))}
      </div>
      <p className="m-0 mt-2 text-xs font-bold text-accent">{view.pairs.length} pairs: each needs one more copy for a 2-star</p>
    </div>
  );
}

/** Enough of a unit for a shop card, from the figure's plain fields. */
function cardUnit(u: FigureShopUnit): UnitView {
  return { ...u, ranged: false, mana: null, ability: null };
}

/** The shop: five cards (one glowing when it completes a star-up), or the level box with its two buttons. */
export function ShopFigure({ view }: { view: View<"shop"> }) {
  if (view.show === "buttons") {
    return (
      <div className="mx-auto flex max-w-[16rem] flex-col items-center gap-2">
        <GoldTab gold={view.gold} />
        <div className="w-full">
          <LevelBox
            level={view.level}
            xpText={view.atTop ? "max" : `${view.xp.have}/${view.xp.need}`}
            xpShare={view.atTop ? 1 : view.xp.have / view.xp.need}
            xpCost={rules.xpCost}
            rerollCost={rules.rerollCost}
            atTop={view.atTop}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="@container">
      {view.bench.length > 0 && (
        <div className="mb-3 flex items-center gap-2">
          <Tag>Bench</Tag>
          {view.bench.map((unit, i) => (
            <FaceTile key={i} unit={unit} size="sm" name={false} />
          ))}
        </div>
      )}
      {/* Three over two, centred, so each card has room for its name; five across only in a wide picture. */}
      <div className="flex flex-wrap justify-center gap-1">
        {view.cards.map((unit, i) => (
          <span key={unit.id} className="block w-[calc((100%-0.5rem)/3)] min-w-0 @[42rem]:w-[calc((100%-1rem)/5)]">
            <ShopCard unit={cardUnit(unit)} traitIcons={{}} upgrade={i === view.upgradeAt} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** This file's kinds (units, starup, bench, shop) in the shared frame: what the server's CardFigure hands a figure of these kinds to. */
export function UnitCardFigure({ view }: { view: Extract<FigureView, { kind: "units" | "starup" | "bench" | "shop" }> }) {
  return <FigureFrame view={view}>{body(view)}</FigureFrame>;
}

function body(view: Extract<FigureView, { kind: "units" | "starup" | "bench" | "shop" }>) {
  switch (view.kind) {
    case "units":
      return <UnitsFigure view={view} />;
    case "starup":
      return <StarupFigure view={view} />;
    case "bench":
      return <BenchFigure view={view} />;
    case "shop":
      return <ShopFigure view={view} />;
  }
}
