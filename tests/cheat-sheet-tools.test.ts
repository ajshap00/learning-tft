import { describe, expect, it } from "vitest";
import raw from "@/content/glossary.json";
import { getGlossary } from "@/lib/glossary";
import { buildSearchIndex } from "@/lib/search/build";
import { componentBuilds, prepare, search } from "@/lib/search/match";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";
import { NO_UNIT_FILTER, filterUnits, isFiltering } from "@/lib/sets/unit-filter";

const lookup = getSetLookup(currentSetNumber());
const sheet = lookup ? toCheatSheet(lookup) : null;
const glossary = getGlossary();
const index = prepare(buildSearchIndex({ sheet, augments: [], glossary }));

describe.runIf(sheet)("cheat sheet search over the real set", () => {
  const s = sheet!;

  it("lists a component, then every item it builds with the right recipe, for each component", () => {
    for (const part of s.components) {
      // The first word of its name (at least 3 letters), as a player would type it: "tear", "giants", "needlessly".
      const word = part.name.split(/\s+/).find((w) => w.replace(/[^a-z]/gi, "").length >= 3) ?? part.name;
      const result = search(index, word, "all");
      expect(result.hits[0], word).toMatchObject({ c: "item", id: part.id, component: true });
      const expected = s.recipes.filter((r) => r.recipe?.some((p) => p.id === part.id));
      expect(result.builds?.from).toBe(part.id);
      expect(new Set(result.builds?.ids)).toEqual(new Set(expected.map((r) => r.id)));
      const at = result.builds!.at;
      const group = result.hits.slice(at, at + expected.length);
      expect(group.map((h) => h.id)).toEqual(result.builds?.ids);
      for (const hit of group) {
        const item = s.recipes.find((r) => r.id === hit.id)!;
        expect(hit.c).toBe("item");
        expect(hit.recipe).toEqual([item.recipe![0].id, item.recipe![1].id]);
        expect(hit.recipe).toContain(part.id);
      }
    }
  });

  it("typing a component name lists the component first, the double build next, and never cuts the group", () => {
    const tear = s.components.find((c) => /tear/i.test(c.name));
    if (!tear) return;
    const result = search(index, "Tear", "all");
    expect(result.hits[0].id).toBe(tear.id);
    const double = s.recipes.find((r) => r.recipe?.every((p) => p.id === tear.id));
    if (double) expect(result.hits[1].id).toBe(double.id);
    expect(componentBuilds(index, tear.id)).toEqual(result.builds?.ids);
    // Every build sits together, before any weaker match (an augment named after it, say).
    const at = result.builds!.at;
    const ids = result.hits.slice(at, at + (result.builds?.ids.length ?? 0)).map((h) => h.id);
    expect(ids).toEqual(result.builds?.ids);
  });

  it("keeps finished items whose own name matches above the component's builds", () => {
    // A finished item whose name starts with a component's first word ("Giant ...", "Spa..."): typing that word finds it
    // right after the component, never under a dozen builds.
    let checked = 0;
    for (const word of s.components.flatMap((part) => {
      const letters = part.name.replace(/[^a-z]/gi, "").toLowerCase();
      return [letters.slice(0, 3), letters.slice(0, 5)];
    })) {
      const result = search(index, word, "all");
      const best = result.hits[0];
      if (!best?.component) continue;
      const namesake = [...s.recipes, ...s.components].find((r) => r.id !== best.id && r.name.toLowerCase().startsWith(word));
      if (!namesake) continue;
      const where = result.hits.findIndex((h) => h.id === namesake.id);
      expect(where, `${word} -> ${namesake.name}`).toBeLessThan(result.builds?.at ?? 1);
      checked += 1;
    }
    // The real set has such names ("giant", "spa"); the check must not pass by skipping them all.
    expect(checked).toBeGreaterThan(0);
  });

  it("finds a finished item, a unit, a trait and a word, each with its type", () => {
    const item = s.recipes[0];
    expect(search(index, item.name, "all").hits[0]).toMatchObject({ c: "item", id: item.id });
    const unit = s.units[0];
    expect(search(index, unit.name, "all").hits.find((h) => h.c === "unit")?.id).toBe(unit.id);
    const trait = s.traits[0];
    expect(search(index, trait.name, "all").hits[0]).toMatchObject({ c: "trait", id: trait.id });
    expect(search(index, "slow roll", "all").hits[0]).toMatchObject({ c: "term", name: "slow roll" });
    // The type filter narrows to one kind.
    expect(search(index, trait.name, "unit").hits.every((h) => h.c === "unit")).toBe(true);
  });

  it("filters units by trait, cost and text", () => {
    const trait = s.traits[0];
    const members = filterUnits(s.units, s.traits, { ...NO_UNIT_FILTER, trait: trait.id });
    expect(members.length).toBeGreaterThan(0);
    expect(members.every((u) => trait.unitIds.includes(u.id))).toBe(true);
    expect(members.length).toBe(s.units.filter((u) => trait.unitIds.includes(u.id)).length);
    const cheap = filterUnits(s.units, s.traits, { ...NO_UNIT_FILTER, trait: trait.id, cost: members[0].cost });
    expect(cheap.every((u) => u.cost === members[0].cost && trait.unitIds.includes(u.id))).toBe(true);
    const named = filterUnits(s.units, s.traits, { ...NO_UNIT_FILTER, text: s.units[0].name.toUpperCase() });
    expect(named.map((u) => u.id)).toContain(s.units[0].id);
    expect(filterUnits(s.units, s.traits, NO_UNIT_FILTER)).toHaveLength(s.units.length);
    expect(isFiltering(NO_UNIT_FILTER)).toBe(false);
    expect(isFiltering({ ...NO_UNIT_FILTER, text: " x " })).toBe(true);
  });
});

describe("glossary grouping", () => {
  it("groups every word by topic, in the file's topic order, keeping ids", () => {
    const file = raw as { groups: string[]; terms: { term: string; group: string; example?: string }[] };
    expect(glossary.groups.map((g) => g.name)).toEqual(file.groups.filter((name) => file.terms.some((t) => t.group === name)));
    expect(glossary.count).toBe(file.terms.length);
    for (const group of glossary.groups) for (const entry of group.entries) expect(entry.group).toBe(group.name);
    // Examples come through with their placeholders filled.
    const withExample = glossary.groups.flatMap((g) => g.entries).filter((e) => e.example);
    expect(withExample.length).toBe(file.terms.filter((t) => t.example).length);
    for (const e of withExample) expect(e.example).not.toMatch(/\{\{/);
  });

  it("says components, never item parts", () => {
    const words = JSON.stringify(raw).toLowerCase();
    expect(words).not.toMatch(/item parts?\b/);
  });
});
