import Image from "next/image";
import type { UnitView } from "@/lib/sets/catalog";

/** The game outlines a unit by what it costs: 1 grey, 2 green, 3 blue, 4 purple, 5 gold. */
export const COST_FILL: Record<number, string> = {
  1: "bg-cost-1",
  2: "bg-correct",
  3: "bg-sky",
  4: "bg-cost-4",
  5: "bg-accent",
};

/** The same cost colours as an outline. */
export const COST_RING: Record<number, string> = {
  1: "ring-cost-1",
  2: "ring-correct",
  3: "ring-sky",
  4: "ring-cost-4",
  5: "ring-accent",
};

export type PortraitUnit = Pick<UnitView, "cost" | "portraitUrl" | "splashUrl">;

/**
 * A unit's face, used by every game picture and the cheat sheet: the square
 * portrait when the set has it (256px source), else the wide picture cropped
 * toward the face. It fills a box the caller sizes with `className`. `sizes`
 * should be twice the box's CSS width so the picture stays sharp on 2x
 * screens (and on 1x screens the browser still picks a 2x file). `edge` adds
 * the cost-coloured outline; `dim` greys it out.
 */
export function UnitPortrait({
  unit,
  sizes,
  className = "",
  edge = false,
  dim = false,
}: {
  unit: PortraitUnit;
  sizes: string;
  className?: string;
  edge?: boolean;
  dim?: boolean;
}) {
  const ring = edge ? `ring-2 ${COST_RING[unit.cost] ?? "ring-cost-1"}` : "";
  const src = unit.portraitUrl ?? unit.splashUrl;
  // The picture fills the box, so the box must be positioned; callers may place it absolutely.
  const position = className.split(/\s+/).includes("absolute") ? "" : "relative";
  return (
    <span className={`${position} block overflow-hidden bg-sunken ${ring} ${className}`}>
      {src && (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          quality={90}
          className={`object-cover transition-[filter] duration-200 ${unit.portraitUrl ? "" : "object-[76%_30%]"} ${
            dim ? "grayscale" : ""
          }`}
        />
      )}
    </span>
  );
}
