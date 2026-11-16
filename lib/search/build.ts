// Builds the cheat sheet's search index from what the page already shows: the
// set's units, traits and items (the cheat sheet's own lists), its augments and
// the glossary. Pure (type-only imports), so tests can feed it small fixtures.
// Every name and line is existing text: official names, the item's recipe or
// stats, the trait's summary, the augment's game text, the glossary meaning.
import type { Glossary } from "@/lib/glossary";
import type { CheatSheet } from "@/lib/sets/cheat-sheet";
import type { ItemView } from "@/lib/sets/catalog";
import type { SetAugment } from "@/lib/sets/lookup";
import { shortLine, type SearchEntry } from "./match";

const TIER_WORD = { silver: "Silver", gold: "Gold", prismatic: "Prismatic" } as const;

function itemEntry(item: ItemView, meta: string, text: string | undefined, tags: string[], shorthand: ItemShorthand): SearchEntry {
  const also = shorthand[item.id];
  return {
    c: "item",
    id: item.id,
    name: item.name,
    ...(also?.length ? { also } : {}),
    meta,
    ...(text ? { text } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    icon: {
      kind: "item",
      url: item.imageUrl,
      ...(item.category ? { category: item.category } : {}),
      ...(item.unframedIcon ? { unframed: true } : {}),
    },
  };
}

/** Shorthand players type for items, by item id (data/sets/<set>/search-aliases.json). */
export type ItemShorthand = Record<string, string[]>;

export type SearchSources = {
  sheet: Pick<CheatSheet, "units" | "traits" | "components" | "recipes" | "radiants" | "artifacts"> | null;
  augments: SetAugment[];
  glossary: Glossary;
  shorthand?: ItemShorthand;
};

/** Every entry, in the page's order: units by cost, items, traits, augments by name, then words. */
export function buildSearchIndex({ sheet, augments, glossary, shorthand = {} }: SearchSources): SearchEntry[] {
  const entries: SearchEntry[] = [];
  if (sheet) {
    for (const unit of sheet.units) {
      const traits = unit.traits.map((t) => t.name);
      // Its ability's name finds it too (what the Units section's own box used to find; audit C-10).
      const ability = unit.ability?.name && unit.ability.name !== unit.name ? unit.ability.name : null;
      entries.push({
        c: "unit",
        id: unit.id,
        name: unit.name,
        ...(ability ? { also: [ability] } : {}),
        meta: `${unit.cost}-cost`,
        ...(traits.length > 0 ? { tags: traits } : {}),
        icon: { kind: "unit", url: unit.portraitUrl ?? unit.splashUrl, cost: unit.cost },
      });
    }
    const seen = new Set<string>();
    const add = (entry: SearchEntry) => {
      if (seen.has(entry.id)) return;
      seen.add(entry.id);
      entries.push(entry);
    };
    for (const part of sheet.components) {
      add({ ...itemEntry(part, "Component", part.statLine?.length ? part.statLine.join(", ") : shortLine(part.description), [], shorthand), component: true });
    }
    for (const item of sheet.recipes) {
      const entry = itemEntry(item, item.categoryLabel ?? "Finished item", item.madeFromText ?? shortLine(item.description), item.recipe?.map((p) => p.name) ?? [], shorthand);
      add(item.recipe ? { ...entry, recipe: [item.recipe[0].id, item.recipe[1].id] } : entry);
    }
    for (const item of sheet.radiants) {
      add(itemEntry(item, item.categoryLabel ?? "Radiant item", shortLine(item.description), item.radiantOf ? [item.radiantOf.name] : [], shorthand));
    }
    for (const item of sheet.artifacts) add(itemEntry(item, item.categoryLabel ?? "Artifact", shortLine(item.description), [], shorthand));
    for (const trait of sheet.traits) {
      const text = shortLine(trait.summary) ?? shortLine(trait.steps[0]?.text);
      entries.push({
        c: "trait",
        id: trait.id,
        name: trait.name,
        meta: trait.breakpoints.join(" · "),
        ...(text ? { text } : {}),
        icon: { kind: "trait", url: trait.iconUrl },
      });
    }
  }
  for (const augment of augments) {
    entries.push({
      c: "augment",
      id: augment.id,
      name: augment.name,
      meta: augment.tier ? `${TIER_WORD[augment.tier]} augment` : "Augment",
      ...(augment.description ? { text: augment.description } : {}),
      icon: { kind: "augment", url: augment.imageUrl, tier: augment.tier },
    });
  }
  for (const group of glossary.groups) {
    for (const word of group.entries) {
      const text = shortLine(word.meaning);
      entries.push({
        c: "term",
        id: word.anchor,
        name: word.term,
        ...(word.alsoCalled.length > 0 ? { also: word.alsoCalled } : {}),
        meta: group.name,
        ...(text ? { text } : {}),
        ...(word.lesson ? { lesson: word.lesson } : {}),
      });
    }
  }
  return entries;
}
