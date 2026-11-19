import { BOARD_FIT } from "@/config/boards";
import { buildFromItems } from "@/lib/sets/builds";
import { baseName, componentShortName, toItemView, toUnitView, unitInBuild, type Catalog, type ItemView, type TraitRef, type UnitView } from "@/lib/sets/catalog";
import type { SetAugment, SetLookup } from "@/lib/sets/lookup";
import { isTankRole, parseRole } from "@/lib/sets/roles";
import { itemDamageLean } from "@/lib/game/item-fit";
import { traitRows, type DemoTrait } from "@/lib/sets/trait-rows";
import { type BoardNote, type BoardNotesFile, type NotesCatalogue, type StageKey } from "./notes";
import { boardLayoutOptions, type FormationIntentsFile } from "./intents";
import { generateLayout, layoutUnit, type Layout } from "./positioning";
import { itemsCarryId } from "./present";
import { augmentPriority, carouselPriority, type AugmentCategory } from "./priority";
import { boardStrength, type Strength } from "./strength";
import { styleGroup, type StyleGroup } from "./styles";
import { teamPlannerCode } from "./team-code";
import { whenBox, type WhenBox, type WhenContext } from "./when";
import { derivedNotes, fastLevelOf, fillTimings, playSteps, spacesOf, traitCounts, type PlayStep, type StyleFacts, type TipInput, type TipNotes, type TipUnit } from "./tips";

export type { PlayStep, TextPart } from "./tips";

/**
 * Everything the Recommended boards page says about a board beyond the raw
 * facts in data/sets/<set>/meta-boards.json (which units, which items,
 * which sites show it, and the source guide's structured fields), plus the hand-entered stage plans in board-notes.json (./notes),
 * is worked out here and in ./tips from the set catalogue, in our own words.
 * Where the units stand is worked out by our own rules (./positioning); no
 * position is saved. So it stays right after a refresh and never copies a
 * site's text or layout. Pure:
 * the caller passes the files, the lookup and the rules.
 */

/** Shape of data/sets/<set>/meta-boards.json, written by `npm run fetch-meta-boards`. */
export type MetaBoardsFile = {
  checkedOn: string;
  patch: string;
  sources: { name: string; url: string; how: "fetched" | "read by hand" }[];
  boards: {
    id: string;
    units: { unit: string; stars?: number; items: string[] }[];
    carry: string;
    seenOn: string[];
    popularity: number;
    /** The source guide's structured facts (scripts/lib/meta-boards.mjs `resolveGuide`). */
    guide?: GuideFacts;
    /** The level the board rerolls at, from another source's tag. */
    rollLevel?: { level: number; from: string };
    /** The board this one is a slight variation of (same carry and play style, several units shared); the page shows it as a tab on that board. */
    variantOf?: string;
    /**
     * Play numbers over the whole current patch from the stats sites that give them: the site's comp and its unit
     * overlap with the board, games, share of that site's games (0..1), average place (1..8), 1st-place and top-4 rates (0..1).
     */
    stats?: { from: string; comp?: string; overlap?: number; games: number; share: number; avgPlace: number; winRate?: number; top4Rate?: number }[];
    /**
     * Conditions under which the board places clearly better than its own average, from one stats site's comp in
     * one window (scripts/lib/meta-comps.mjs `liftsOf`): an emblem, the carry's full build or an item on the board,
     * how often it was seen (`count`), the average place with it and the comp's own average (`base`).
     */
    lifts?: { kind: "emblem" | "item" | "build"; items: string[]; unit?: string; count: number; avgPlace: number; base: number; from: string; comp?: string; window?: string }[];
  }[];
};

export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type GuideFacts = {
  from: string;
  style: StyleFacts | null;
  difficulty: Difficulty | null;
  /** The guide's early board: its units, and the items the holder carries (item ids). Early units are placed by our positioning rules too. */
  early: { unit: string; holdsItems?: true; items?: string[] }[];
  lateUpgrades: ({ unit: string; replaces: string } | { unit: string; atLevel: number })[];
  carousel: string[];
  augmentKinds: string[];
  /** Example augments (set augment ids, the guide's main one first), at most five. */
  augments?: string[];
  /** Units of the source's board left off ours (not in the catalogue, like summons). */
  leftOut: string[];
};

/** Most example augments a card shows. */
export const MAX_SHOWN_AUGMENTS = 5;

/** The example augments to show: best ones first, then the guide's, once each, only those the set data knows, at most five. */
export function shownAugments(best: string[], guide: string[], resolve: (id: string) => SetAugment | undefined): SetAugment[] {
  return [...new Set([...best, ...guide])].flatMap((id) => {
    const a = resolve(id);
    return a ? [a] : [];
  }).slice(0, MAX_SHOWN_AUGMENTS);
}

/** Problems with a card's augments: unknown ids, more than five, or one listed twice. */
export function checkAugments(augments: { id: string }[], resolve: (id: string) => unknown): string[] {
  const problems: string[] = [];
  if (augments.length > MAX_SHOWN_AUGMENTS) problems.push(`${augments.length} augments, over ${MAX_SHOWN_AUGMENTS}`);
  const seen = new Set<string>();
  for (const a of augments) {
    if (!resolve(a.id)) problems.push(`augment ${a.id} is not in the set data`);
    if (seen.has(a.id)) problems.push(`augment ${a.id} is listed twice`);
    seen.add(a.id);
  }
  return problems;
}

/** The rules the tips use (data/rules.json). */
export type TipRules = {
  copiesForThreeStar?: number;
  copiesToUpgrade?: number;
  maxInterestGold?: number;
  poolCopiesCost1?: number;
  poolCopiesCost2?: number;
  poolCopiesCost3?: number;
  poolCopiesCost4?: number;
  poolCopiesCost5?: number;
};

/** The cheat sheet's level guide (data/levelling.json `normal`): rounds per level, "2-1 or 2-3" cells allowed. */
export type LevelGuideRows = { level: number; winning: string; mixed: string; losing: string }[];

/** Level guide rows as the rounds each level may be reached at. */
export function levelGuideRounds(rows: LevelGuideRows | undefined): Record<number, string[]> | undefined {
  if (!rows) return undefined;
  return Object.fromEntries(
    rows.map((r) => [r.level, [...new Set([r.winning, r.mixed, r.losing].flatMap((cell) => cell.split(/\s+or\s+/).map((x) => x.trim())))]]),
  );
}

/** Most traits a board's trait list shows: inactive ones only fill up to this; every active trait is always listed (traitRows). */
const TRAIT_LIMIT = 8;

export type BoardPiece = { row: number; col: number; unit: UnitView; stars?: number; items: ItemView[] };
export type HeldItems = { unit: UnitView; items: ItemView[] };

export type BoardView = {
  id: string;
  /** The name every page shows: the owner's nickname for the board when it has one, else `plainName`. */
  name: string;
  /** The rule name, its top trait(s) and carry ("Adaptor Sivir"; `boardName`, unique among the boards): the panel shows it under a nickname, and search finds it. */
  plainName: string;
  popularity: number;
  /** How the board is played, as the page groups boards (./styles): "Fast 8", "Level 7 reroll (3-cost carry)". */
  style: StyleGroup;
  /** Strong, Playable, Niche, Too weak or Not rated yet this patch, from its own saved play facts by the rule in config/boards.ts (./strength). */
  strength: Strength;
  /** The board this one is a variation of (shown as a tab on it), or null for a board of its own. */
  variantOf: string | null;
  /** For a variation, what differs from its main board, in a few words ("Rengar for Kog'Maw"); else null. */
  variation: string | null;
  /** For a main board, its variations' ids, in saved order. */
  variants: string[];
  /** The units where our positioning rules (./positioning) stand them. */
  pieces: BoardPiece[];
  /** The layout behind `pieces`: each unit's hexes and reason, the carry side and the build order (./positioning). */
  layout: Layout;
  /** Traits the units carry, switched-on first (lib/sets/trait-rows). */
  traits: DemoTrait[];
  /** How many traits are switched on: what a player has to keep track of. */
  activeTraitCount: number;
  /** The level the full board needs: team spaces its units fill (a unit can take more than one). */
  level: number;
  carry: HeldItems;
  tank: HeldItems | null;
  /**
   * "How to play it": the Plan (play style) line, then with a stage plan
   * Stages 1-2, Stage 3, Stage 4 and Stage 5 and later; without one, Early,
   * Middle and Late. Each block is a few short bullets (`sentences`, with
   * glossary words marked in `parts`). Steps with nothing true to say are
   * left out.
   */
  steps: PlayStep[];
  /** "Play it when" / "Skip it when" lines (./when), built from the board's facts. */
  when: WhenBox;
  /** "Carousel priority": the top components (never finished items), best first, with their short names (./priority `carouselPriority`). */
  carouselPriority: { item: ItemView; short: string }[];
  /** "Augment priority": Items, Combat and Economy, each once, best first (./priority `augmentPriority`). */
  augmentPriority: AugmentCategory[];
  /** Example augments that suit the board: the notes' best ones first, then the guide's, each resolved in the set data, at most `MAX_SHOWN_AUGMENTS`. */
  augments: SetAugment[];
  /** The source guide's difficulty, or null. */
  difficulty: Difficulty | null;
  /** What the steps were built from, for `checkTips`. */
  tipInput: TipInput;
  /** Where the stage plan comes from: the hand-written notes, the usual timings, or none (Plan, Early, Middle, Late). Kept in the data, never shown. */
  planFrom: "notes" | "timings" | null;
  /** The code that pastes this board's units into the game's Team Planner (./team-code), or null when a unit has no planner code. */
  teamCode: string | null;
};

/** The board's name: its top trait (or top two, to tell boards apart) and its carry, with no "with" between (owner, 2026-11-15: "Invoker Ahri"). */
export function boardName(traitNames: string[], carryName: string, useTwo: boolean | 3 = false): string {
  const [first, second, third] = traitNames;
  if (!first) return `Built around ${carryName}`;
  if (useTwo === 3 && second && third) return `${first}, ${second} and ${third} ${carryName}`;
  return useTwo && second ? `${first} and ${second} ${carryName}` : `${first} ${carryName}`;
}

/**
 * What a variation changes from its main board, in a few words, from the
 * units by name: one or two swaps ("Rengar for Kog'Maw", "adds Lux",
 * "without Lux"); with more changes, the variation's leading trait that the
 * main board does not lead with ("Bastion team"). A version the owner put under a main board with another
 * carry (data/sets/<set>/meta-boards-owner.json) is named by its carry ("Morgana carry").
 */
export function variationLabel(
  main: { units: string[]; traits: string[]; carry?: string },
  variant: { units: string[]; traits: string[]; carry?: string },
  takenTraits: readonly string[] = [],
): string {
  if (main.carry && variant.carry && main.carry !== variant.carry) return `${variant.carry} carry`;
  const added = [...new Set(variant.units.filter((u) => !main.units.includes(u)))];
  const removed = [...new Set(main.units.filter((u) => !variant.units.includes(u)))];
  const list = (names: string[]) => names.join(" and ");
  if (added.length <= 2 && removed.length <= 2) {
    if (added.length > 0 && removed.length > 0) return `${list(added)} for ${list(removed)}`;
    if (added.length > 0) return `adds ${list(added)}`;
    if (removed.length > 0) return `without ${list(removed)}`;
  }
  // A trait another version of the same board leads with (`takenTraits`) never names this one.
  const lead = variant.traits.find((t) => t !== main.traits[0] && !takenTraits.includes(t)) ?? (takenTraits.includes(variant.traits[0]) ? undefined : variant.traits[0]);
  return lead ? `${lead} team` : `${added.length} units swapped`;
}

/**
 * The board's tank, as the Recommended boards page names it: of the units
 * that are not the carry and hold an item, the one whose game role is a tank
 * with the most items (the first in saved order on a tie); on a board with no
 * such unit, the first melee one. The teaching examples (./examples) use the
 * same unit.
 */
export function boardTank<T extends { items: readonly unknown[] }>(units: readonly T[], carry: T, unitOf: (unit: T) => Pick<UnitView, "ranged" | "role">): T | null {
  const holders = units.filter((u) => u !== carry && u.items.length > 0);
  const tanks = holders.filter((u) => isTankRole(unitOf(u)));
  if (tanks.length > 0) return tanks.reduce((best, u) => (u.items.length > best.items.length ? u : best));
  return holders.find((u) => !unitOf(u).ranged) ?? null;
}

/** Words in game text that mean a unit, trait step or item changes team size or slots. */
const TEAM_SIZE_WORDS = /team slot|team size/i;
const SLOTS = /takes up (\d+) team slots?/i;
const TRAIT_BONUS = /grants \+(\d+) to the (.+?) trait/i;
const EMBLEM = /^(.+) Emblem$/;

/**
 * What a unit's own trait changes, read from the game's trait text (a trait
 * only that unit carries): the team spaces it takes ("takes up 2 team
 * slots") and extra count it adds to a trait ("grants +2 to the X trait").
 * The game counts such a unit as N of that trait in all, its own place
 * included (owner, 2026-11-12: Elder Dragon makes 7 Riftbeast with five
 * other Riftbeasts), so `bonus` is what it adds beyond the one it already
 * is when it carries the trait. Text about slots or team size that does not read is returned in
 * `unread`, so `checkTips` fails rather than a level being wrong.
 */
export function unitEffects(
  unit: { name: string; traits: TraitRef[] },
  traits: Catalog["traits"],
): { slots: number; bonus: Record<string, number>; unread: string[] } {
  let slots = 1;
  const bonus: Record<string, number> = {};
  const unread: string[] = [];
  for (const ref of unit.traits) {
    const trait = traits.find((t) => t.id === ref.id);
    if (!trait || trait.unitIds.length !== 1) continue;
    const text = trait.summary ?? "";
    const wide = SLOTS.exec(text);
    if (wide) slots = Number(wide[1]);
    const extra = TRAIT_BONUS.exec(text);
    const target = extra ? traits.find((t) => t.name.toLowerCase() === extra[2].trim().toLowerCase()) : undefined;
    if (extra && target) {
      const own = unit.traits.some((t) => t.id === target.id) ? 1 : 0;
      const more = Number(extra[1]) - own;
      if (more > 0) bonus[target.id] = (bonus[target.id] ?? 0) + more;
    }
    if ((TEAM_SIZE_WORDS.test(text) && !wide) || (extra && !target)) unread.push(`${trait.name}'s text on ${baseName(unit.name)}`);
  }
  return { slots, bonus, unread };
}

/**
 * Traits a unit gains from the emblems it holds ("<Trait> Emblem", by the
 * item's catalogue name), unless it has the trait already. Items that look
 * like emblems but match no trait, or that change team size, are returned in
 * `unread`.
 */
export function emblemTraits(unit: { name: string; traits: TraitRef[] }, items: ItemView[], traits: Catalog["traits"]): { gained: TraitRef[]; unread: string[] } {
  const gained: TraitRef[] = [];
  const unread: string[] = [];
  for (const item of items) {
    if (TEAM_SIZE_WORDS.test(item.description ?? "")) unread.push(`${item.name} on ${baseName(unit.name)}`);
    const m = EMBLEM.exec(item.name);
    if (!m) continue;
    const trait = traits.find((t) => t.name.toLowerCase() === m[1].trim().toLowerCase());
    if (!trait) unread.push(`${item.name} on ${baseName(unit.name)}`);
    else if (!unit.traits.some((t) => t.id === trait.id) && !gained.some((t) => t.id === trait.id)) gained.push({ id: trait.id, name: trait.name, iconUrl: trait.iconUrl });
  }
  return { gained, unread };
}

/** What `validateBoardNotes` needs from the set lookup and the saved boards. */
export function notesCatalogue(lookup: SetLookup, file: MetaBoardsFile): NotesCatalogue {
  return {
    unit: (id) => lookup.unit(id) !== undefined,
    trait: (id) => {
      const trait = lookup.trait(id);
      return trait ? { breakpoints: trait.breakpoints } : null;
    },
    augment: (id) => lookup.augment(id) !== undefined,
    emblem: (id) => EMBLEM.test(lookup.item(id)?.name ?? ""),
    boardIds: new Set(file.boards.map((b) => b.id)),
  };
}

/** Words that mark a trait step as being about the shop. */
const SHOP_WORDS = /\bshops?\b/i;

/**
 * The page's view of every saved board whose units all resolve in the
 * catalogue. `notes`: the hand-entered stage plans (already validated), or
 * null. `intents`: the boards' formation intents (lib/boards/intents, already validated), or null.
 * `nicknames`: the owner's board names by board id (lib/boards/index `loadNicknames`), shown in place of the rule name.
 */
export function toBoardViews(
  file: MetaBoardsFile,
  lookup: SetLookup,
  catalog: Catalog,
  rules: TipRules = {},
  notes: BoardNotesFile | null = null,
  levelGuide: LevelGuideRows | undefined = undefined,
  rerollGuide: { cost?: number; stayAt: number; rollAt?: string }[] = [],
  intents: FormationIntentsFile | null = null,
  nicknames: Readonly<Record<string, string>> = {},
): BoardView[] {
  const guideRounds = levelGuideRounds(levelGuide);
  const planner = lookup.teamPlanner();
  // The levelling guide's reroll round per level it stays at ("level 5, roll around 3-1"), for plans built without notes.
  const rollAt = Object.fromEntries(rerollGuide.flatMap((r) => (r.rollAt ? [[r.stayAt, r.rollAt]] : [])));
  const guideStay = new Map(rerollGuide.flatMap((r) => (r.cost !== undefined ? [[r.cost, r.stayAt] as const] : [])));
  /**
   * The level a reroll board rolls at: the saved one (a source's tag, else the guide's), raised to the levelling
   * guide's level for its carry's cost when no hand notes explain a lower one. A 2-cost carry rolls around level 6
   * (docs/rules/spending.md); a lower tag from a board that also 3-stars cheaper units would ask for every 3-star a
   * level early, with one round before the next level (audit B-8).
   */
  const rerollLevel = (board: MetaBoardsFile["boards"][number], carryCost: number, handNotes: boolean): number | null => {
    const saved = board.rollLevel?.level ?? null;
    if (handNotes || board.guide?.style?.kind !== "reroll") return saved;
    const stay = guideStay.get(carryCost);
    return stay !== undefined && (saved === null || saved < stay) ? stay : saved;
  };
  const tipTraits = catalog.traits.map((t) => ({
    id: t.id,
    name: t.name,
    breakpoints: t.breakpoints,
    members: new Set(t.unitIds.map((id) => baseName(lookup.unit(id)?.name ?? id))).size,
    shopSteps: t.steps.filter((step) => SHOP_WORDS.test(step.text)).map((step) => step.units),
  }));
  const tipUnit = (id: string, stars = 1, items: ItemView[] = []): TipUnit | null => {
    const set = lookup.unit(id);
    if (!set) return null;
    const view = toUnitView(set, lookup);
    const { slots, bonus } = unitEffects(view, catalog.traits);
    const { gained } = emblemTraits(view, items, catalog.traits);
    return {
      id,
      name: baseName(view.name),
      cost: view.cost,
      stars,
      traitIds: [...view.traits, ...gained].map((t) => t.id),
      ...(slots > 1 ? { slots } : {}),
      ...(Object.keys(bonus).length > 0 ? { bonus } : {}),
      ...(gained.length > 0 ? { emblemTraitIds: gained.map((t) => t.id) } : {}),
    };
  };
  const guideParts = (
    board: MetaBoardsFile["boards"][number],
    views: { entry: { unit: string; stars?: number }; view: UnitView; items: ItemView[] }[],
    carryId: string,
    unread: string[],
    note: BoardNote | undefined,
  ) => {
    const guide = board.guide;
    const known = <T,>(list: (T | null)[]) => list.filter((x): x is T => x !== null);
    const noteUnits = (n: BoardNote) => {
      const ids = new Set<string>();
      for (const key of Object.keys(n.stages ?? {}) as StageKey[]) {
        for (const step of n.stages?.[key] ?? []) {
          if (step.do === "roll") step.for.forEach((t) => ids.add(t.unit));
          if (step.do === "trait") (step.for ?? []).forEach((id) => ids.add(id));
          if (step.do === "backup") [step.unit, step.for].forEach((id) => ids.add(id));
          if (step.do === "key") ids.add(step.unit);
          if (step.do === "play" || step.do === "add") step.units.forEach((id) => ids.add(id));
        }
      }
      return known([...ids].map((id) => tipUnit(id, views.find((v) => v.entry.unit === id)?.entry.stars ?? 1)));
    };
    // A note without stages carries only augment facts: the plan then comes from the usual timings.
    const handNotes: TipNotes | undefined = note?.stages
      ? {
          pattern: note.pattern,
          stages: fillTimings(note.stages, notes?.timings?.[note.pattern]),
          holders: known(note.itemHolders.map((id) => tipUnit(id))),
          units: noteUnits(note),
        }
      : undefined;
    // A reroll board saved with no star data at all still rolls its carry to 3 stars (what a reroll board is for),
    // so its plan, roll target and contest lines aim there rather than at a 2-star. The picture keeps the saved stars.
    const noStarData = guide?.style?.kind === "reroll" && views.every((v) => v.entry.stars === undefined);
    const starsOf = (entry: { unit: string; stars?: number }) => entry.stars ?? (noStarData && entry.unit === carryId ? 3 : 1);
    // The unit the damage items go to, when the carry is a tank holding only tank items: early holders keep its items.
    const itemsCarry = itemsCarryId(views.map((v) => ({ unit: v.view, items: v.items })), carryId);
    // A unit that takes the item carry's place must be able to use its items (audit B-19: a magic unit for a carry
    // holding three attack items): its own recommended items include at least `holderSharedItems` of them.
    const carryHeld = new Set(views.find((v) => v.entry.unit === (itemsCarry ?? carryId))?.items.map((i) => i.id) ?? []);
    // A unit with build profiles (lib/sets/builds) is judged by the build the carry's items would give it.
    const itemsFor = (unit: string) => {
      const builds = lookup.unit(unit)?.builds;
      if (!builds) return lookup.recommendedItems(unit);
      return lookup.buildItems(unit, buildFromItems(builds, [...carryHeld].map((id) => (lookup.item(id)?.statValues ?? []).map((st) => st.key))));
    };
    const takesItems = (unit: string) => itemsFor(unit).filter((id) => carryHeld.has(id)).length >= Math.min(BOARD_FIT.holderSharedItems, carryHeld.size);
    const tipInput: TipInput = {
      board: known(views.map((v) => tipUnit(v.entry.unit, starsOf(v.entry), v.items))),
      carryId,
      ...(itemsCarry && itemsCarry !== carryId ? { itemsCarryId: itemsCarry } : {}),
      style: guide?.style ?? null,
      rollLevel: rerollLevel(board, views.find((v) => v.entry.unit === carryId)?.view.cost ?? 0, note?.stages !== undefined),
      early: known((guide?.early ?? []).map((e) => {
        const u = tipUnit(e.unit);
        return u ? { ...u, ...(e.holdsItems ? { holdsItems: true } : {}) } : null;
      })),
      upgrades: known(
        (guide?.lateUpgrades ?? []).map((up) => {
          const u = tipUnit(up.unit);
          if (!u) return null;
          if ("atLevel" in up) return { unit: u, atLevel: up.atLevel };
          if (up.replaces === (itemsCarry ?? carryId) && !takesItems(up.unit)) return null;
          const was = views.find((v) => v.entry.unit === up.replaces);
          const replaces = was ? tipUnit(up.replaces, was.entry.stars ?? 1) : null;
          return replaces ? { unit: u, replaces } : null;
        }),
      ),
      traits: tipTraits,
      shopOdds: lookup.shopOdds(),
      copiesForThreeStar: rules.copiesForThreeStar ?? null,
      maxInterestGold: rules.maxInterestGold ?? null,
      ...(unread.length > 0 ? { unread } : {}),
      ...(guideRounds ? { levelGuide: guideRounds } : {}),
    };
    // Without notes, a stage plan from the guide and the usual timings, when the style has a pattern.
    const tipNotes = handNotes ?? (notes ? derivedNotes(tipInput, notes.timings, rollAt) : undefined);
    if (tipNotes) tipInput.notes = tipNotes;
    // The augment row: the notes' ranked kinds, else the guide's; a board whose carry needs specific items (a required
    // emblem, or three or more of one component) puts Items first when the data is silent.
    const emblemRequired = notes?.emblemRequired?.[board.id] ?? [];
    const carryParts = (views.find((v) => v.entry.unit === carryId)?.items ?? []).flatMap((i) => i.recipe ?? []).map((r) => r.id);
    const augments = augmentPriority({
      ranked: note && note.augmentPriority.length > 0 ? note.augmentPriority.flat() : (guide?.augmentKinds ?? []),
      plan: fastLevelOf(tipInput) !== undefined ? "fast" : guide?.style?.kind === "reroll" || tipInput.rollLevel !== null ? "reroll" : null,
      itemsFirst: emblemRequired.length > 0 || carryParts.some((id) => carryParts.filter((x) => x === id).length >= 3),
    });
    const whenContext: WhenContext = {
      tipInput,
      item: (id) => {
        const item = lookup.item(id);
        if (!item) return null;
        const view = toItemView(item, lookup);
        return { id, name: view.name, component: item.isComponent, parts: item.recipe ? [...item.recipe] : [], stats: (view.stats ?? []).map((st) => st.key), lean: itemDamageLean(view) };
      },
      roleOf: (unitId) => {
        // A unit on this board plays the build its items decide (lib/sets/builds), with that build's role.
        const shown = views.find((v) => v.entry.unit === unitId)?.view.role;
        if (shown && !shown.estimated) return { damage: shown.damage, job: shown.job };
        const role = parseRole(lookup.unit(unitId)?.role);
        return role === "unknown" ? undefined : { damage: role.damage, job: role.job };
      },
      heldItems: views.flatMap((v) => v.items.map((i) => ({ item: i.id, holder: v.entry.unit }))),
      pool: [rules.poolCopiesCost1, rules.poolCopiesCost2, rules.poolCopiesCost3, rules.poolCopiesCost4, rules.poolCopiesCost5].map((n) => n ?? 0),
      copiesToUpgrade: rules.copiesToUpgrade ?? null,
      emblemRequired,
      // Every unit in the set with a trait, once per name (the When box judges which openers the set allows).
      traitMembers: (traitId) => {
        const members = new Map<string, { id: string; name: string; cost: number }>();
        for (const id of catalog.traits.find((t) => t.id === traitId)?.unitIds ?? []) {
          const set = lookup.unit(id);
          const name = baseName(set?.name ?? id);
          if (set && !members.has(name)) members.set(name, { id, name, cost: set.cost });
        }
        return [...members.values()];
      },
    };
    return {
      steps: playSteps(tipInput),
      whenContext,
      augmentPriority: augments,
      augments: shownAugments(note?.bestAugments ?? [], guide?.augments ?? [], (id) => lookup.augment(id)),
      difficulty: guide?.difficulty ?? null,
      tipInput,
      planFrom: tipNotes ? (tipNotes.derived ? "timings" : "notes") : null,
    } as const;
  };

  const drafts = file.boards
    .slice()
    .sort((a, b) => a.popularity - b.popularity)
    .flatMap((board) => {
      const units = board.units.map((u) => ({ entry: u, set: lookup.unit(u.unit) }));
      if (units.some((u) => !u.set)) return [];
      const views = units.map(({ entry, set }) => {
        const items = entry.items.flatMap((id) => {
          const item = lookup.item(id);
          return item ? [toItemView(item, lookup)] : [];
        });
        // A unit whose ability works differently by build is shown as the build its items decide (lib/sets/builds).
        return { entry, view: unitInBuild(toUnitView(set!, lookup), items), items };
      });
      const carry = views.find((v) => v.entry.unit === board.carry);
      if (!carry) return [];

      const layout = generateLayout(
        views.map((v) => layoutUnit(v.view, v.items, catalog.traits, { slots: unitEffects(v.view, catalog.traits).slots, stars: v.entry.stars ?? 1 })),
        { carryId: board.carry, ...boardLayoutOptions(intents, board.id) },
      );
      const pieces: BoardPiece[] = layout.placements.map((p) => {
        const v = views[p.index];
        return { row: p.row, col: p.col, unit: v.view, ...(v.entry.stars ? { stars: v.entry.stars } : {}), items: v.items };
      });

      // The trait list counts what the picture really gives: emblem traits, and a unit's own
      // trait bonus (traitRows counts each listed trait once per unit, so a bonus of 2 is listed twice more).
      const unread: string[] = [];
      const counted = views.map((v) => {
        const effects = unitEffects(v.view, catalog.traits);
        const emblems = emblemTraits(v.view, v.items, catalog.traits);
        unread.push(...effects.unread, ...emblems.unread);
        const extra = Object.entries(effects.bonus).flatMap(([id, n]) => {
          const ref = v.view.traits.find((t) => t.id === id) ?? catalog.traits.find((t) => t.id === id);
          return ref ? Array.from({ length: n }, () => ({ id: ref.id, name: ref.name, iconUrl: ref.iconUrl })) : [];
        });
        return { ...v.view, traits: [...v.view.traits, ...emblems.gained, ...extra] };
      });
      const traits = traitRows(counted, catalog.traits, catalog.units, TRAIT_LIMIT);
      // A trait step that changes team size would change the level the board needs.
      const counts = traitCounts(counted.map((u) => ({ id: u.id, traitIds: u.traits.map((t) => t.id) })));
      for (const t of catalog.traits) {
        const n = counts.get(t.id) ?? 0;
        if (t.steps.some((step) => step.units <= n && TEAM_SIZE_WORDS.test(step.text))) unread.push(`${t.name}'s team size step`);
      }
      const active = traits.filter((t) => t.active);
      const tankView = boardTank(views, carry, (v) => v.view);
      const carryName = baseName(carry.view.name);
      const guided = guideParts(board, views, carry.view.id, unread, notes?.boards[board.id]);
      const plainPart = (id: string) => lookup.item(id)?.category === "part";
      // A board is named after the traits most of its units share, so one-unit traits
      // (drawn first in the trait list because they show as gold) never lead the name.
      const named = [...active].sort((a, b) => Number(a.count <= 1) - Number(b.count <= 1) || b.count - a.count);
      // The carry's items count double: the unit holding the damage items (a tank carry holding only tank items
      // hands that role on, and then counts as the main tank itself).
      const damageId = itemsCarryId(views.map((v) => ({ unit: v.view, items: v.items })), carry.view.id) ?? carry.view.id;
      const damageHolder = views.find((v) => v.entry.unit === damageId) ?? carry;
      const mainTank = damageHolder !== carry ? carry : tankView;
      const carouselPriorityIds = carouselPriority(damageHolder.items, mainTank && mainTank !== damageHolder ? mainTank.items : [], plainPart);
      return [
        {
          board,
          carryName,
          carryCost: carry.view.cost,
          traitNames: named.map((t) => t.name),
          // The same order as ids: the When box's opener can fall back on the trait the name leads with.
          traitIds: named.map((t) => t.id),
          unitNames: views.map((v) => baseName(v.view.name)),
          view: {
            id: board.id,
            popularity: board.popularity,
            // The chip names the carry's own cost: a source's "2-Cost Reroll" tag can sit on a board whose carry costs 1;
            // and a fast board's actual level (the plan's roll for its carry), as its panel's Plan line does.
            style: styleGroup(
              board.guide?.style?.kind === "reroll" ? { ...board.guide.style, carryCost: carry.view.cost } : board.guide?.style,
              rerollLevel(board, carry.view.cost, notes?.boards[board.id]?.stages !== undefined),
              fastLevelOf(guided.tipInput),
            ),
            strength: boardStrength(board.stats),
            pieces,
            layout,
            traits,
            activeTraitCount: active.length,
            level: spacesOf(views.map((v) => ({ id: v.entry.unit, slots: unitEffects(v.view, catalog.traits).slots }))),
            carry: { unit: carry.view, items: carry.items },
            tank: tankView ? { unit: tankView.view, items: tankView.items } : null,
            carouselPriority: carouselPriorityIds.flatMap((id) => {
              const item = lookup.item(id);
              if (!item) return [];
              const view = toItemView(item, lookup);
              return [{ item: view, short: componentShortName(view.name) }];
            }),
            ...guided,
            teamCode: planner ? teamPlannerCode(board.units.map((u) => u.unit), planner.codes, planner.setKey) : null,
          },
        },
      ];
    });

  const oneTraitNames = drafts.map((d) => boardName(d.traitNames, d.carryName));
  // A variation whose main board is not shown stands as a board of its own.
  const byId = new Map(drafts.map((d) => [d.board.id, d]));
  const mainOf = (d: (typeof drafts)[number]) => {
    const main = d.board.variantOf ? byId.get(d.board.variantOf) : undefined;
    return main && !main.board.variantOf ? main : undefined;
  };
  // Two boards with the same short name get their second trait too.
  const twoTraitNames = drafts.map((d, i) => boardName(d.traitNames, d.carryName, oneTraitNames.some((name, j) => j !== i && name === oneTraitNames[i])));
  // Two boards with the same two-trait name: the later one (in popularity order) gets its third trait too.
  const names = twoTraitNames.map((name, i) => (twoTraitNames.slice(0, i).includes(name) ? boardName(drafts[i].traitNames, drafts[i].carryName, 3) : name));
  // Each version of a board gets its own label: a later one never leads with a trait an earlier one leads with.
  const labels = new Map<string, string>();
  const takenFor = new Map<string, string[]>();
  for (const d of drafts) {
    const main = mainOf(d);
    if (!main) continue;
    const taken = takenFor.get(main.board.id) ?? [];
    labels.set(d.board.id, variationLabel({ units: main.unitNames, traits: main.traitNames, carry: main.carryName }, { units: d.unitNames, traits: d.traitNames, carry: d.carryName }, taken));
    takenFor.set(main.board.id, [...taken, ...d.traitNames.slice(0, 2)]);
  }
  return drafts.map((d, i) => {
    const main = mainOf(d);
    // The When box's opener falls back on the trait the board's name leads with.
    const { whenContext: draft, ...rest } = d.view;
    const whenContext: WhenContext = { ...draft, definingTraitId: d.traitIds[0] ?? null };
    const view: BoardView = {
      ...rest,
      when: whenBox(whenContext),
      // The owner's nickname (data/sets/<set>/meta-boards-owner.json `name`) replaces the shown name only: the rule
      // names above stay unique on their own, and versions keep their labels (variationLabel reads units and traits).
      name: nicknames[d.board.id] ?? names[i],
      plainName: names[i],
      variantOf: main ? main.board.id : null,
      variation: main ? (labels.get(d.board.id) ?? null) : null,
      variants: drafts.filter((x) => mainOf(x) === d).map((x) => x.board.id),
    };
    // The When box's inputs hold lookup functions, so they stay beside the view (whenContextOf), never in it:
    // a board is a plain object that can be handed to a client component.
    whenContexts.set(view, whenContext);
    return view;
  });
}

const whenContexts = new WeakMap<BoardView, WhenContext>();

/** What a board's When box was built from, for `checkWhen` (kept out of the view: it holds functions). */
export function whenContextOf(view: BoardView): WhenContext | undefined {
  return whenContexts.get(view);
}

/**
 * The boards the "Master two go-to boards" lesson and the home page's
 * picture show: the most played (popularity 1), up to `limit`. Internal use
 * of the board statistics (owner, 2026-11-15: stats are internal only): the
 * pick may follow popularity, but no page says so, and the browser gets the
 * boards through `pictureBoard`, without it. Pure; keeps each board as it is.
 */
export function lessonBoards<T extends { popularity: number }>(boards: T[], limit = 3): T[] {
  return boards
    .slice()
    .sort((a, b) => a.popularity - b.popularity)
    .slice(0, limit);
}

/** What a lesson's board picture draws (components/lesson/visuals/StarterBoards): no popularity, strength, tips or tip input. */
export type PictureBoard = Pick<BoardView, "id" | "name" | "pieces" | "carry" | "traits" | "level" | "difficulty" | "steps">;

/**
 * A board as a client lesson picture gets it: an allow-list of the fields it
 * draws, so its popularity and strength label (internal only, owner,
 * 2026-11-15) never reach the browser.
 */
export function pictureBoard(b: BoardView): PictureBoard {
  return { id: b.id, name: b.name, pieces: b.pieces, carry: b.carry, traits: b.traits, level: b.level, difficulty: b.difficulty, steps: b.steps };
}
