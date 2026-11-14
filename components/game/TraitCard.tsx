"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { TraitView } from "@/lib/sets/catalog";
import { TraitInfo, type TraitMember } from "./InfoCards";

/** The page's traits and the units that carry them, sent once per page (see TraitCatalogProvider). */
export type TraitCatalog = { traits: TraitView[]; units: TraitMember[] };

type Entry = { trait: TraitView; members: TraitMember[] };
const Catalog = createContext<Map<string, Entry> | null>(null);

/**
 * Makes every trait of the current set known to the trait badges below it,
 * so a badge needs only the trait's id (and its count) to open the full
 * card. Sent once per page instead of a card per badge: a lobby or the
 * cheat sheet shows hundreds of badges.
 */
export function TraitCatalogProvider({ catalog, children }: { catalog: TraitCatalog; children: ReactNode }) {
  const map = useMemo(() => {
    const units = new Map(catalog.units.map((u) => [u.id, u]));
    return new Map(
      catalog.traits.map((trait) => [trait.id, { trait, members: trait.unitIds.flatMap((id) => units.get(id) ?? []) }]),
    );
  }, [catalog]);
  return <Catalog.Provider value={map}>{children}</Catalog.Provider>;
}

/** Trait pictures by name from the page's catalogue, for places that know a trait only by its name (the boards search). */
export function useTraitIconsByName(): Map<string, string | null> {
  const map = useContext(Catalog);
  return useMemo(() => new Map([...(map?.values() ?? [])].map(({ trait }) => [trait.name, trait.iconUrl])), [map]);
}

/**
 * A trait's card for a badge: the full card when the page's catalogue knows
 * the id, else (a trait from another set) a small card with its name and
 * count.
 */
export function TraitCardContent({
  id,
  name,
  iconUrl,
  count,
  onBoard,
}: {
  id: string;
  name: string;
  iconUrl: string | null;
  count?: number;
  onBoard?: string[];
}) {
  const entry = useContext(Catalog)?.get(id);
  const trait: TraitView = entry?.trait ?? { id, name, iconUrl, breakpoints: [], summary: "", steps: [], unitIds: [] };
  const nextAt = count === undefined ? null : (trait.breakpoints.find((n) => n > count) ?? null);
  return <TraitInfo trait={trait} members={entry?.members ?? []} count={count} nextAt={nextAt} onBoard={onBoard} />;
}
