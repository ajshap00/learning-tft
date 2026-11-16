import { gradeBuild, MAX_HELD, type HeroPlacement, type HeroRoundsFile } from "./types";

/** What the validator needs from the set data (a SetLookup fits). */
export type HeroSetFacts = {
  setNumber: number;
  unit(id: string): { role?: string | null; range?: number | null } | undefined;
  item(id: string): { isComponent: boolean } | undefined;
  /** The item two components make, or undefined. */
  combine(a: string, b: string): string | undefined;
};

/** Every way to split the components into pairs (each pair one item). */
function pairings(parts: string[]): [string, string][][] {
  if (parts.length === 0) return [[]];
  const [first, ...rest] = parts;
  return rest.flatMap((other, i) => pairings(rest.filter((_, j) => j !== i)).map((p) => [[first, other] as [string, string], ...p]));
}

/** Every order of a list. */
function orders<T>(list: T[]): T[][] {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map((o) => [x, ...o]));
}

/**
 * Problems with a rounds file, as sentences (empty when it is sound): units,
 * items and recipes must exist in the set; a carry must be ranged and a tank
 * a tank by its role; each unit must have a free slot; every pair of
 * components must make an item with a line of text; and every way to pair
 * the components and hand one item to each unit must earn exactly one build,
 * with one "great" build to show as the pro pick.
 */
export function validateHeroRounds(file: HeroRoundsFile, set: HeroSetFacts): string[] {
  const errors: string[] = [];
  if (file.setNumber !== set.setNumber) errors.push(`file is for set ${file.setNumber}, set data is ${set.setNumber}`);
  for (const round of file.rounds) {
    const at = (msg: string) => errors.push(`${round.id}: ${msg}`);
    if (!round.title.trim()) at("no title");
    if (round.components.length !== round.units.length * 2) at("needs two components per unit");
    for (const u of round.units) {
      const unit = set.unit(u.unit);
      if (!unit) {
        at(`unknown unit ${u.unit}`);
        continue;
      }
      const role = unit.role ?? "";
      if (u.job === "tank" && !/Tank/.test(role)) at(`${u.unit} is not a tank (${role})`);
      if (u.job === "carry" && ((unit.range ?? 1) < 2 || /Tank/.test(role))) at(`${u.unit} is not a ranged carry`);
      if (u.holds.length + 1 > MAX_HELD) at(`${u.unit} has no free item slot`);
      for (const h of u.holds) {
        const item = set.item(h.item);
        if (!item || item.isComponent) at(`${u.unit} holds ${h.item}, not a finished item of the set`);
        if (h.clue !== undefined && !h.clue.trim()) at(`empty clue on ${h.item}`);
      }
    }
    for (const c of round.components) if (!set.item(c)?.isComponent) at(`${c} is not a component`);
    for (let i = 0; i < round.components.length; i++) {
      for (let j = i + 1; j < round.components.length; j++) {
        const made = set.combine(round.components[i], round.components[j]);
        if (!made) at(`no recipe for ${round.components[i]} + ${round.components[j]}`);
        else if (!round.itemLines[made]?.trim()) at(`no item line for ${made}`);
      }
    }
    for (const b of round.builds) {
      if (!b.reason.trim()) at(`a ${b.tier} build has no reason`);
      if (Boolean(b.place) === Boolean(b.items)) at(`a ${b.tier} build needs either place or items`);
    }
    if (round.builds.filter((b) => b.tier === "great" && b.place).length !== 1) at("needs exactly one great build with places");
    // Every finished build earns exactly one grade.
    const unitIds = round.units.map((u) => u.unit);
    for (const pairing of pairings(round.components)) {
      const items = pairing.map(([a, b]) => set.combine(a, b));
      if (items.some((i) => !i)) continue;
      for (const order of orders(items as string[])) {
        const placement: HeroPlacement = Object.fromEntries(unitIds.map((u, k) => [u, order[k]]));
        const matches = round.builds.filter((b) => gradeBuild({ builds: [b] }, placement));
        const label = unitIds.map((u) => `${u}=${placement[u]}`).join(", ");
        if (matches.length === 0) at(`no grade for ${label}`);
        else if (matches.filter((b) => b.place).length > 1 || (matches.length > 1 && !matches.some((b) => b.place))) at(`more than one grade for ${label}`);
      }
    }
    // A build naming items the components cannot make is a typo.
    const makeable = new Set(round.components.flatMap((a, i) => round.components.slice(i + 1).map((b) => set.combine(a, b))));
    for (const b of round.builds) {
      for (const id of [...Object.values(b.place ?? {}), ...(b.items ?? [])]) if (!makeable.has(id)) at(`${b.tier} build names ${id}, which these components cannot make`);
      for (const u of Object.keys(b.place ?? {})) if (!unitIds.includes(u)) at(`${b.tier} build places on ${u}, not on the board`);
    }
  }
  return errors;
}

