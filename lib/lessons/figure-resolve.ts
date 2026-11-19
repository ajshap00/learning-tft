import "server-only";

import rules from "@/data/rules.json";
import { carryBuilds, finalPiece, hexesTouch, meleeCarryCover, openingItem, PICTURE_WHAT, tankBuild, traitTrio } from "./example-boards";
import { pickExamples, type ExampleUse } from "./example-needs";
import { lessonAugmentView } from "./augment-examples";
import { cardAt, type AugmentCardView } from "./augment-choice";
import { roleChart } from "./role-chart";
import { STREAK_STEPS, stepLengths, streakGold, streakOf, type FightResult } from "./streaks";
import type { AugmentsShow, FigureSpec, OfferCard, StageFocus } from "./figures";
import type { SceneSpec, ScenarioState } from "./scenarios";
import { resolveScene, sceneBoard } from "./scenario-scene";
import type { ExampleBoard, ExamplePiece } from "@/lib/boards/examples";
import { lossDamage, stageBaseDamage } from "@/lib/game/player-damage";
import { xpToNextLevel as xpToNext } from "@/lib/game/sandbox";
import { stageRounds, type RoundKind, type StageRound } from "@/lib/game/stage-rounds";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type Catalog, type ItemView, type TraitView, type UnitView } from "@/lib/sets/catalog";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { teachingBoards, toDemoScreen } from "@/lib/sets/demo-screen";
import type { SetLookup } from "@/lib/sets/lookup";
import { ROLE_DAMAGE_NAME, ROLE_JOBS, roleName, type RoleDamage } from "@/lib/sets/roles";
import { stepTiers, tierAt, type ActiveTier, type TraitTier } from "@/lib/sets/tiers";

/*
 * Turns a card's figure spec (./figures) into the plain props its picture
 * draws (components/lesson/figures), on the server, from the current set's
 * data: units and items from the catalogue or one of the saved example
 * boards (./example-needs picks them by rule), numbers from data/rules.json
 * and the set's shop odds. Nothing is chosen by name. Only what the picture
 * draws is kept (a face, not the unit's whole card), so the page stays small.
 * A spec the set cannot fill (no saved boards, no augments) resolves to null
 * and the card shows no figure.
 */

/** Enough of a unit to draw its face in its cost frame. */
export type FigureFace = { name: string; cost: number; portraitUrl: string | null; splashUrl: string | null };
/** Enough of an item to draw its icon. */
export type FigureItem = { name: string; imageUrl: string | null; category?: string; unframedIcon?: boolean };
/** A unit in a row: its face, star level, a short note under it and the items it holds. */
export type FigureUnit = { face: FigureFace; stars: number; note?: string; items?: FigureItem[]; lit?: boolean };
export type FigureTrait = { name: string; iconUrl: string | null; breakpoints: number[]; tiers: ActiveTier[] };
/** A unit as a shop card shows it. */
export type FigureShopUnit = FigureFace & { id: string; traits: { id: string; name: string }[] };

type Base = { alt: string; label: string | null };

export type FigureView = Base &
  (
    | { kind: "units"; rows: { caption?: string; units: FigureUnit[] }[]; note?: string }
    | { kind: "starup"; from: FigureUnit; copies: number; to: FigureUnit }
    | { kind: "bench"; show: "pairs"; slots: (FigureUnit | null)[]; pairs: number[][] }
    | { kind: "bench"; show: "sell"; units: FigureUnit[]; values: number[] }
    | { kind: "shop"; show: "row" | "upgrade"; cards: FigureShopUnit[]; upgradeAt: number | null; bench: FigureUnit[] }
    | { kind: "shop"; show: "buttons"; level: number; atTop: boolean; xp: { have: number; need: number }; gold: number }
    | { kind: "trait"; show: "members" | "bench" | "ladder"; trait: FigureTrait; count: number; tier: TraitTier; board: FigureUnit[]; bench: FigureUnit[] }
    | { kind: "recipe"; parts: [FigureItem, FigureItem]; item: FigureItem; holder: FigureUnit | null; makes: string | null }
    | { kind: "items"; show: "stacked" | "spread" | "carry" | "tank" | "holder"; holders: FigureUnit[]; stats: { words: string; have: boolean }[] }
    /** Every pictured standard component with the stats it gives (set data), for "which component gives what". */
    | { kind: "items"; show: "components"; parts: { item: FigureItem; words: string }[] }
    | {
        kind: "board";
        pieces: { row: number; col: number; face: FigureFace; stars: number; marked: boolean }[];
        glow: { row: number; col: number }[];
        note: string | null;
        /** The step's traits as the game's trait list shows them (switched-on first), when the spec asks for them. */
        traitList?: { trait: FigureTrait; count: number; tier: TraitTier }[];
      }
    | { kind: "stages"; stage: string; rounds: StageRound[]; legend: { kind: RoundKind; word: string; focus: boolean }[] }
    | { kind: "gold"; show: "interest"; gold: number; interest: number; steps: { at: number; lit: boolean }[] }
    | { kind: "gold"; show: "income"; rows: { word: string; gold: number }[]; total: number }
    | { kind: "gold"; show: "growth"; start: number; saved: number[]; interest: number[] }
    | { kind: "level"; level: number; maxLevel: number; xp: { have: number; need: number }; odds: number[] | null }
    | { kind: "odds"; rows: { level: number; percents: number[] }[]; cost: number | null }
    | { kind: "streak"; results: FightResult[]; streakKind: FightResult | null; length: number; gold: number; steps: { words: string; gold: number; lit: boolean }[] }
    | { kind: "health"; show: "lobby"; players: { name: string; health: number; you: boolean; picture: string | null }[] }
    | { kind: "health"; show: "places"; players: { place: number; you: boolean; picture: string | null }[]; cutoff: number }
    | { kind: "health"; show: "loss"; stage: number; base: number; perUnit: number; survivors: FigureUnit[]; damage: number; before: number; bar: HealthBar }
    | { kind: "augments"; cards: { name: string; tier: AugmentCardView["tier"]; imageUrl: string | null; kind: string; short: string }[] }
    | { kind: "checklist"; title: string; items: { text: string; ticked: boolean }[] }
  );

type Context = {
  lookup: SetLookup;
  catalog: Catalog;
  boards: Record<ExampleUse, ExampleBoard | null>;
  setNumber: number;
};

const contexts = new Map<number, Context | null>();

/** The set data figures read, worked out once per set (the pages are static). */
function context(): Context | null {
  const setNumber = currentSetNumber();
  if (!contexts.has(setNumber)) {
    const lookup = getSetLookup(setNumber);
    if (!lookup) {
      contexts.set(setNumber, null);
    } else {
      const catalog = getCatalog(lookup);
      const parts = catalog.components.filter((c) => c.imageUrl);
      contexts.set(setNumber, { lookup, catalog, boards: pickExamples(teachingBoards(lookup), parts), setNumber });
    }
  }
  return contexts.get(setNumber) ?? null;
}

const PICTURE = "Picture of the game";
const EXAMPLE_NUMBERS = `${PICTURE} · example numbers`;

const face = (u: Pick<UnitView, "name" | "cost" | "portraitUrl" | "splashUrl">): FigureFace => ({
  name: u.name,
  cost: u.cost,
  portraitUrl: u.portraitUrl,
  splashUrl: u.portraitUrl ? null : u.splashUrl,
});
const item = (i: ItemView): FigureItem => ({
  name: i.name,
  imageUrl: i.imageUrl,
  ...(i.category ? { category: i.category } : {}),
  ...(i.unframedIcon ? { unframedIcon: true } : {}),
});
const pictured = (u: UnitView) => Boolean(u.portraitUrl ?? u.splashUrl);
const costWords = (cost: number) => `${cost}-cost`;
const starWords = (stars: number) => `${stars}-star`;
const list = (words: string[]) => (words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const sellValue = (cost: number, stars: number) => {
  const copies = rules.copiesToUpgrade ** (stars - 1);
  return stars === 1 || cost === rules.fullSellBackCost ? copies * cost : copies * cost - rules.upgradedSellLoss;
};
const healthAt = (u: UnitView, stars: number) => (u.stats?.health ? Math.round(u.stats.health * (rules.healthStarMultipliers[stars - 1] ?? 1)) : null);
/** The set's shop odds for a level as whole percentages (the files save shares: 0.3 is 30%). */
const percents = (shares: number[]) => shares.map((share) => Math.round(share * 100));
const interestOn = (gold: number) => Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);

function boardLabel(board: ExampleBoard, what: string): string {
  return board.madeUp ? `${PICTURE} · example board` : `${PICTURE} · ${what}`;
}

/** The set's units of one cost with a picture, cheapest name first; units on `prefer` first. */
function unitsOfCost(ctx: Context, cost: number, prefer: ExamplePiece[] = []): UnitView[] {
  const marker = `Set${ctx.setNumber}`;
  const ids = new Set(prefer.map((p) => p.unit.id));
  return ctx.catalog.units
    .filter((u) => u.cost === cost && pictured(u))
    .sort((a, b) => Number(ids.has(b.id)) - Number(ids.has(a.id)) || Number(!!b.splashUrl?.includes(marker)) - Number(!!a.splashUrl?.includes(marker)) || a.name.localeCompare(b.name));
}

/** The units every board shows when a lesson needs "a recommended board": the positioning board (carry behind its tank). */
const mainBoard = (ctx: Context) => ctx.boards.positioning ?? ctx.boards["item-handout"];

/**
 * Why a damage-type picture has no Hybrid unit, or null when it shows one.
 * Says the set has none only when no unit in the whole set carries a Hybrid
 * role; when the set has Hybrid units the picture cannot draw (no picture, or
 * an estimated role), it says nothing rather than guess.
 */
export function hybridNote(setUnits: readonly Pick<UnitView, "role">[], shown: readonly Pick<UnitView, "role">[]): string | null {
  if (shown.some((u) => u.role?.damage === "hybrid")) return null;
  return setUnits.some((u) => u.role?.damage === "hybrid") ? null : "This set has no Hybrid units, so only Attack and Magic show.";
}

function resolveUnits(ctx: Context, spec: Extract<FigureSpec, { kind: "units" }>): FigureView | null {
  const board = mainBoard(ctx);
  const one = (u: UnitView, note?: string, stars = 1): FigureUnit => ({ face: face(u), stars, ...(note ? { note } : {}) });
  switch (spec.pick) {
    case "costs": {
      const units = [1, 2, 3, 4, 5].flatMap((cost) => unitsOfCost(ctx, cost, board?.final.pieces).slice(0, 1));
      if (units.length < 5) return null;
      const copies = (cost: number) => (rules as Record<string, unknown>)[`poolCopiesCost${cost}`] as number;
      const pool = spec.show === "pool";
      return {
        kind: "units",
        label: PICTURE,
        alt: pool
          ? `${PICTURE}: one unit of each cost, 1-cost to 5-cost, with how many copies of each the shared pool holds: ${list(units.map((u) => `${copies(u.cost)} of each ${costWords(u.cost)}`))}.`
          : `${PICTURE}: one unit of each cost in its cost-colored frame: ${list(units.map((u) => `${u.name}, ${costWords(u.cost)}`))}.`,
        rows: [{ units: units.map((u) => one(u, pool ? `${copies(u.cost)} copies` : costWords(u.cost))) }],
      };
    }
    case "carry-and-tank":
    case "board": {
      const b = ctx.boards["item-handout"] ?? board;
      if (!b) return null;
      if (spec.pick === "board") {
        const units = [...b.final.pieces].sort((x, y) => y.row - x.row || x.col - y.col);
        return {
          kind: "units",
          label: boardLabel(b, PICTURE_WHAT.units),
          alt: `${PICTURE}: the ${units.length} units of a recommended board: ${list(units.map((p) => `${p.unit.name} (${costWords(p.unit.cost)})`))}.`,
          rows: [{ units: units.map((p) => one(p.unit, costWords(p.unit.cost), p.stars)) }],
        };
      }
      const carry = finalPiece(b, b.carryId);
      const tank = finalPiece(b, b.tankId);
      if (!carry || !tank) return null;
      return {
        kind: "units",
        label: boardLabel(b, PICTURE_WHAT.units),
        alt: `${PICTURE}: a recommended board's carry, ${carry.unit.name}, and its main tank, ${tank.unit.name}.`,
        rows: [{ units: [one(carry.unit, "Carry", carry.stars), one(tank.unit, "Main tank", tank.stars)] }],
      };
    }
    case "roles":
    case "damage-types":
    case "front-line":
    case "back-line": {
      const chart = roleChart(ctx.catalog.units, ctx.lookup.roleRules());
      const ofJob = (job: (typeof ROLE_JOBS)[number]) => {
        const row = chart.rows.find((r) => r.job === job);
        // Only roles the set's files state: an old download's estimated roles are not shown as facts.
        return row ? [...row.units.attack, ...row.units.magic, ...row.units.hybrid].filter((u) => pictured(u) && !u.role?.estimated).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)) : [];
      };
      const tagged = (u: UnitView) => one(u, u.role ? roleName(u.role) : undefined);
      let units: UnitView[] = [];
      if (spec.pick === "roles") units = ROLE_JOBS.flatMap((job) => ofJob(job).slice(0, 1));
      if (spec.pick === "front-line") units = [...ofJob("tank").slice(0, 2), ...ofJob("fighter").slice(0, 2)];
      if (spec.pick === "back-line") units = [...ofJob("marksman").slice(0, 2), ...ofJob("caster").slice(0, 2)];
      if (spec.pick === "damage-types") {
        const all = chart.rows.flatMap((r) => [...r.units.attack, ...r.units.magic, ...r.units.hybrid]).filter((u) => pictured(u) && !u.role?.estimated);
        units = (["attack", "magic", "hybrid"] as RoleDamage[]).flatMap((d) => all.filter((u) => u.role?.damage === d).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)).slice(0, 1));
        if (units.length < 2) return null;
        const note = hybridNote(ctx.catalog.units, units);
        return {
          kind: "units",
          label: PICTURE,
          alt: `${PICTURE}: one unit of each damage type: ${list(units.map((u) => `${u.name}, ${ROLE_DAMAGE_NAME[u.role!.damage]}`))}.${note ? ` ${note}` : ""}`,
          rows: [{ units: units.map((u) => one(u, ROLE_DAMAGE_NAME[u.role!.damage])) }],
          ...(note ? { note } : {}),
        };
      }
      if (units.length < 2) return null;
      const what = { roles: "one unit of each role", "front-line": "front-line units: tanks and fighters", "back-line": "back-line units: marksmen and casters" }[spec.pick];
      return {
        kind: "units",
        label: PICTURE,
        alt: `${PICTURE}: ${what}: ${list(units.map((u) => `${u.name}, ${u.role ? roleName(u.role) : "role unknown"}`))}.`,
        rows: [{ units: units.map(tagged) }],
      };
    }
    case "upgraded-vs-dearer": {
      const b = ctx.boards["board-stages"];
      if (!b) return null;
      const cheap = [...b.early.pieces].sort((x, y) => x.unit.cost - y.unit.cost)[0]?.unit;
      const dear = cheap && [...b.final.pieces].map((p) => p.unit).filter((u) => u.cost >= cheap.cost + 2).sort((x, y) => x.cost - y.cost)[0];
      if (!cheap || !dear) return null;
      const h2 = healthAt(cheap, 2);
      const h1 = healthAt(dear, 1);
      const note = (stars: number, h: number | null) => `${starWords(stars)}${h ? ` · ${h} health` : ""}`;
      return {
        kind: "units",
        label: boardLabel(b, PICTURE_WHAT.units),
        alt: `${PICTURE}: ${cheap.name}, a ${costWords(cheap.cost)} unit at 2 stars${h2 ? ` with ${h2} health` : ""}, beside ${dear.name}, a ${costWords(dear.cost)} unit at 1 star${h1 ? ` with ${h1} health` : ""}.`,
        rows: [
          { caption: `Upgraded ${costWords(cheap.cost)}`, units: [one(cheap, note(2, h2), 2)] },
          { caption: `1-star ${costWords(dear.cost)}`, units: [one(dear, note(1, h1), 1)] },
        ],
      };
    }
  }
}

function resolveStarup(ctx: Context, stars: 2 | 3): FigureView | null {
  const unit = unitsOfCost(ctx, 1, mainBoard(ctx)?.early.pieces)[0];
  if (!unit) return null;
  const before = stars - 1;
  const hBefore = healthAt(unit, before);
  const hAfter = healthAt(unit, stars);
  const n = rules.copiesToUpgrade;
  return {
    kind: "starup",
    label: PICTURE,
    alt: `${PICTURE}: ${n} ${starWords(before)} copies of ${unit.name} combine into one ${starWords(stars)} ${unit.name}${hBefore && hAfter ? `, health ${hBefore} each before and ${hAfter} after` : ""}.`,
    copies: n,
    from: { face: face(unit), stars: before, ...(hBefore ? { note: `${hBefore} health` } : {}) },
    to: { face: face(unit), stars, ...(hAfter ? { note: `${hAfter} health` } : {}) },
  };
}

function resolveBench(ctx: Context, show: "pairs" | "sell"): FigureView | null {
  if (show === "sell") {
    const unit = unitsOfCost(ctx, 3, mainBoard(ctx)?.final.pieces)[0];
    if (!unit) return null;
    const stars = [1, 2, 3];
    return {
      kind: "bench",
      show,
      label: PICTURE,
      alt: `${PICTURE}: what ${unit.name}, a ${costWords(unit.cost)} unit, sells for: ${list(stars.map((s) => `${sellValue(unit.cost, s)} gold at ${s} star${s > 1 ? "s" : ""}`))}.`,
      units: stars.map((s) => ({ face: face(unit), stars: s })),
      values: stars.map((s) => sellValue(unit.cost, s)),
    };
  }
  const b = ctx.boards["spend-or-save"] ?? mainBoard(ctx);
  if (!b) return null;
  const seen = new Set<string>();
  const cheap = [...b.early.pieces, ...b.final.pieces]
    .map((p) => p.unit)
    .filter((u) => (seen.has(u.id) ? false : (seen.add(u.id), pictured(u))))
    .sort((x, y) => x.cost - y.cost);
  if (cheap.length < 4) return null;
  const [a, c, d, e] = cheap;
  const slots: (FigureUnit | null)[] = [a, a, c, c, d, e].map((u) => ({ face: face(u), stars: 1 }));
  while (slots.length < rules.benchSize) slots.push(null);
  return {
    kind: "bench",
    show,
    label: boardLabel(b, PICTURE_WHAT.units),
    alt: `${PICTURE}: a bench holding two pairs, two copies of ${a.name} and two of ${c.name}, plus ${d.name} and ${e.name}. One more copy turns a pair into a 2-star.`,
    slots,
    pairs: [
      [0, 1],
      [2, 3],
    ],
  };
}

function shopUnit(u: UnitView): FigureShopUnit {
  return { ...face(u), splashUrl: u.splashUrl, id: u.id, traits: u.traits.map((t) => ({ id: t.id, name: t.name })) };
}

/** The level the shop buttons picture shows when its spec names none. */
export const SHOP_BUTTONS_LEVEL = 6;

function resolveShop(ctx: Context, show: "row" | "buttons" | "upgrade", level = SHOP_BUTTONS_LEVEL): FigureView | null {
  if (show === "buttons") {
    const need = xpToNext(level);
    // At the top level there is no more experience to buy: the box reads "max" and Buy XP goes dark.
    const atTop = level >= rules.maxLevel || need <= 0;
    return {
      kind: "shop",
      show,
      label: EXAMPLE_NUMBERS,
      alt: atTop
        ? `${PICTURE}: the level box at level ${level}, the top level, so there is no experience left to buy; Reroll costs ${rules.rerollCost} gold.`
        : `${PICTURE}: the level box at level ${level}, ${Math.round(need / 2)} of ${need} experience to the next level, with Buy XP for ${rules.xpCost} gold and Reroll for ${rules.rerollCost} gold.`,
      level,
      atTop,
      xp: atTop ? { have: 0, need: 0 } : { have: Math.round(need / 2), need },
      gold: 32,
    };
  }
  const b = mainBoard(ctx);
  const seen = new Set<string>();
  const cheap = [...(b?.early.pieces ?? []).map((p) => p.unit), ...unitsOfCost(ctx, 1), ...unitsOfCost(ctx, 2)]
    .filter((u) => u.cost <= 2 && pictured(u) && (seen.has(u.id) ? false : (seen.add(u.id), true)))
    .slice(0, rules.shopSize);
  if (cheap.length < rules.shopSize) return null;
  const cards = cheap.map(shopUnit);
  if (show === "row") {
    return {
      kind: "shop",
      show,
      label: PICTURE,
      alt: `${PICTURE}: a shop of ${rules.shopSize} units: ${list(cheap.map((u) => `${u.name} (${costWords(u.cost)})`))}.`,
      cards,
      upgradeAt: null,
      bench: [],
    };
  }
  const at = 1;
  const pair = cheap[at];
  return {
    kind: "shop",
    show,
    label: PICTURE,
    alt: `${PICTURE}: two copies of ${pair.name} sit on the bench and a third is in the shop, glowing, because buying it makes a 2-star.`,
    cards,
    upgradeAt: at,
    bench: [0, 1].map(() => ({ face: face(pair), stars: 1 })),
  };
}

function figureTrait(t: TraitView): FigureTrait {
  return { name: t.name, iconUrl: t.iconUrl, breakpoints: t.breakpoints, tiers: stepTiers(t) };
}

/**
 * In a worked situation whose picture lists its traits, the trait figure draws that picture's own trait: the
 * switched-on trait with the most units that the board's final team keeps, and the units carrying it there.
 * Null when the picture has none (the figure then falls back to the usual example board).
 */
function sceneTrait(ctx: Context, scene: FigureScene): { board: ExampleBoard; trait: TraitView; units: UnitView[]; count: number } | null {
  if (!scene.spec.traits) return null;
  const view = resolveScene(scene.spec, scene.state);
  const b = sceneBoard(scene.spec, scene.state);
  if (!view?.traitList || !b) return null;
  const kept = new Set(b.final.traits.map((t) => t.id));
  const best = view.traitList
    .filter((t) => t.tier !== "inactive")
    .map((t) => ({ count: t.count, trait: ctx.catalog.traits.find((c) => c.name === t.trait.name) }))
    .filter((x): x is { count: number; trait: TraitView } => Boolean(x.trait && kept.has(x.trait.id)))
    .sort((x, y) => y.count - x.count)[0];
  if (!best) return null;
  const units = view.pieces
    .map((p) => ctx.catalog.units.find((u) => u.name === p.face.name))
    .filter((u): u is UnitView => Boolean(u && u.traits.some((t) => t.id === best.trait.id)));
  return { board: b, trait: best.trait, units, count: best.count };
}

function resolveTrait(ctx: Context, show: "members" | "bench" | "ladder", scene?: FigureScene): FigureView | null {
  const own = scene && show !== "bench" ? sceneTrait(ctx, scene) : null;
  const b = own?.board ?? ctx.boards["trait-tracker"];
  const trio = own ? { traitId: own.trait.id, units: own.units } : b ? traitTrio(b) : null;
  const trait = trio && ctx.catalog.traits.find((t) => t.id === trio.traitId);
  if (!b || !trio || !trait) return null;
  const members = trio.units.filter((u) => u.traits.some((t) => t.id === trait.id)).slice(0, 3);
  const unit = (u: UnitView): FigureUnit => ({ face: face(u), stars: 1 });
  const ft = figureTrait(trait);
  const label = own ? `${PICTURE} · the trait in the picture above` : boardLabel(b, PICTURE_WHAT.units);
  if (show === "bench") {
    const first = trait.breakpoints[0];
    return {
      kind: "trait",
      show,
      label,
      alt: `${PICTURE}: ${members[0].name} is on the board and ${members[1].name} sits on the bench, so the ${trait.name} trait counts 1 of ${first} and stays off.`,
      trait: ft,
      count: 1,
      tier: "inactive",
      board: [unit(members[0])],
      bench: [unit(members[1])],
    };
  }
  const count = show === "ladder" ? (own?.count ?? b.final.traits.find((t) => t.id === trait.id)?.count ?? members.length) : members.length;
  const tier = tierAt(trait, count);
  return {
    kind: "trait",
    show,
    label,
    alt:
      show === "ladder"
        ? `${PICTURE}: the ${trait.name} trait's steps at ${list(trait.breakpoints.map(String))} units, with ${count} on the board lighting the ${tier} step.`
        : `${PICTURE}: ${list(members.map((u) => u.name))} ${members.length === 2 ? "both" : "all"} carry the ${trait.name} trait, so together they switch it on.`,
    trait: ft,
    count,
    tier,
    board: members.map(unit),
    bench: [],
  };
}

function recipeView(label: string, made: ItemView, parts: [ItemView, ItemView], holder: FigureUnit | null, makes: string | null, altExtra = ""): FigureView {
  return {
    kind: "recipe",
    label,
    alt: `${PICTURE}: ${parts[0].name} plus ${parts[1].name} make ${made.name}${altExtra}.`,
    parts: [item(parts[0]), item(parts[1])],
    item: item(made),
    holder,
    makes,
  };
}

/** A worked situation's own moment, so its walkthrough figure can draw what that moment's picture shows. */
export type FigureScene = { spec: SceneSpec; state: ScenarioState };

/**
 * A situation's recipe figure when its picture has components waiting: the
 * item those very components make, on the unit the picture outlines (its
 * carry, or the early holder standing in for it), so the walkthrough's recipe
 * matches the board above it. Null when the picture has no two components.
 */
function sceneRecipe(ctx: Context, scene: FigureScene): FigureView | null {
  const view = resolveScene(scene.spec, scene.state);
  const b = sceneBoard(scene.spec, scene.state);
  if (!view || !b || view.parts.length < 2) return null;
  const byName = (name: string) => ctx.catalog.components.find((c) => c.name === name && c.imageUrl);
  const p0 = byName(view.parts[0].name);
  const p1 = byName(view.parts[1].name);
  if (!p0 || !p1) return null;
  const makes = (i: ItemView) => Boolean(i.imageUrl && i.recipe && [i.recipe[0].id, i.recipe[1].id].sort().join() === [p0.id, p1.id].sort().join());
  const made = (finalPiece(b, b.carryId)?.items ?? []).find(makes) ?? ctx.catalog.recipes.find(makes);
  if (!made) return null;
  const carryName = finalPiece(b, b.carryId)?.unit.name;
  const holderName = b.early.pieces.find((p) => p.unit.id === b.holderId)?.unit.name ?? b.final.pieces.find((p) => p.unit.id === b.holderId)?.unit.name;
  const carry = view.pieces.find((p) => p.face.name === carryName);
  const stand = carry ? null : view.pieces.find((p) => p.face.name === holderName);
  const who = carry ?? stand;
  const holder: FigureUnit | null = who ? { face: who.face, stars: who.stars, note: carry ? "Carry" : "Item holder" } : null;
  const altExtra = carry ? `, an item for ${carry.face.name}, this board's carry` : stand ? `, an item ${stand.face.name} holds until the carry arrives` : "";
  return recipeView(`${PICTURE} · what the waiting components make`, made, [p0, p1], holder, null, altExtra);
}

/**
 * In a worked situation whose picture lists its traits, the emblem figure shows a craftable emblem that lifts one
 * of the board's traits a step (one more unit reaches its next breakpoint). Null when none does.
 */
function sceneEmblem(ctx: Context, scene: FigureScene, partsOf: (i: ItemView) => [ItemView, ItemView] | null): ItemView | null {
  if (!scene.spec.traits) return null;
  const view = resolveScene(scene.spec, scene.state);
  if (!view) return null;
  // Count each trait over the distinct units on the board, as the game does.
  const names = new Set(view.pieces.map((p) => p.face.name));
  const counts = new Map<string, number>();
  for (const u of ctx.catalog.units) if (names.has(u.name)) for (const t of u.traits) counts.set(t.id, (counts.get(t.id) ?? 0) + 1);
  return (
    ctx.catalog.recipes.find((r) => {
      if (!r.imageUrl || r.category !== "emblem" || !r.trait || !partsOf(r)) return false;
      const count = counts.get(r.trait.id);
      const trait = ctx.catalog.traits.find((t) => t.id === r.trait!.id);
      return count !== undefined && Boolean(trait?.breakpoints.includes(count + 1));
    }) ?? null
  );
}

function resolveRecipe(ctx: Context, which: "carry" | "tank" | "opening" | "emblem" | "special", scene?: FigureScene): FigureView | null {
  const part = (id: string) => ctx.catalog.components.find((c) => c.id === id && c.imageUrl);
  const partsOf = (i: ItemView): [ItemView, ItemView] | null => {
    const p = i.recipe?.map((r) => part(r.id));
    return p && p[0] && p[1] ? [p[0], p[1]] : null;
  };
  // In a worked situation whose picture has components waiting, the carry or opening recipe is the one those components make.
  if (scene?.spec.parts && (which === "carry" || which === "opening")) {
    const own = sceneRecipe(ctx, scene);
    if (own) return own;
  }
  if (which === "emblem" || which === "special") {
    const made = (which === "emblem" && scene ? sceneEmblem(ctx, scene, partsOf) : null) ?? ctx.catalog.recipes.find((r) => r.imageUrl && (which === "emblem" ? r.category === "emblem" && r.trait : r.category === "tactician") && partsOf(r));
    if (!made) return null;
    const makes = which === "emblem" ? `Adds the ${made.trait!.name} trait` : "One more unit on the board";
    return recipeView(PICTURE, made, partsOf(made)!, null, makes, which === "emblem" ? `, an emblem that gives its holder the ${made.trait!.name} trait` : ", which lets one more unit fight on your board");
  }
  if (which === "carry") {
    const b = ctx.boards["item-combine"];
    const carry = b && finalPiece(b, b.carryId);
    const build = b && carryBuilds(b, ctx.catalog.components)[0];
    if (!b || !carry || !build) return null;
    return recipeView(boardLabel(b, PICTURE_WHAT.carry), build.item, build.parts, { face: face(carry.unit), stars: carry.stars, note: "Carry" }, null, `, an item for ${carry.unit.name}, a recommended board's carry`);
  }
  if (which === "tank") {
    const b = ctx.boards["team-strength"];
    const tank = b && tankBuild(b);
    const made = tank?.items.find((i) => partsOf(i));
    if (!b || !tank || !made) return null;
    return recipeView(boardLabel(b, PICTURE_WHAT.tank), made, partsOf(made)!, { face: face(tank.unit), stars: 1, note: "Main tank" }, null, `, an item for ${tank.unit.name}, a recommended board's tank`);
  }
  const b = ctx.boards["opening-check"];
  const made = b && openingItem(b);
  const holder = b?.early.pieces.find((p) => p.unit.id === b.holderId);
  if (!b || !made || !partsOf(made) || !holder) return null;
  return recipeView(boardLabel(b, PICTURE_WHAT.opening), made, partsOf(made)!, { face: face(holder.unit), stars: holder.stars, note: "Early holder" }, null, `, built early on ${holder.unit.name}`);
}

const STAT_ORDER = ["health", "armor", "magic resist"];

function resolveItems(ctx: Context, show: "stacked" | "spread" | "carry" | "tank" | "holder" | "components"): FigureView | null {
  if (show === "components") {
    // Standard components only: the ones with saved stats (special components make emblems and the like).
    const parts = ctx.catalog.components.filter((c) => c.imageUrl && c.statWords?.length).map((c) => ({ item: item(c), words: list(c.statWords!) }));
    if (parts.length === 0) return null;
    return {
      kind: "items",
      show,
      label: PICTURE,
      alt: `${PICTURE}: each component and what it gives: ${parts.map((p) => `${p.item.name}, ${p.words}`).join("; ")}.`,
      parts,
    };
  }
  if (show === "holder") {
    const b = ctx.boards["board-stages"];
    const holder = b?.early.pieces.find((p) => p.unit.id === b.holderId);
    const carry = b && finalPiece(b, b.carryId);
    if (!b || !holder || !carry || holder.items.length === 0) return null;
    return {
      kind: "items",
      show,
      label: boardLabel(b, PICTURE_WHAT.units),
      alt: `${PICTURE}: early on ${holder.unit.name} holds ${list(holder.items.map((i) => i.name))}; later the items move to ${carry.unit.name}, the board's carry.`,
      holders: [
        { face: face(holder.unit), stars: holder.stars, note: "Early holder", items: holder.items.map(item) },
        { face: face(carry.unit), stars: carry.stars, note: "Final carry", items: holder.items.map(item) },
      ],
      stats: [],
    };
  }
  if (show === "tank") {
    const b = ctx.boards["team-strength"] ?? ctx.boards["item-handout"];
    const tank = b && tankBuild(b);
    if (!b || !tank || tank.items.length === 0) return null;
    const words = new Set(tank.items.flatMap((i) => i.statWords ?? []));
    return {
      kind: "items",
      show,
      label: boardLabel(b, PICTURE_WHAT.tank),
      alt: `${PICTURE}: ${tank.unit.name}, a recommended board's tank, holding ${list(tank.items.map((i) => i.name))}, which give ${list(STAT_ORDER.filter((w) => words.has(w)))}.`,
      holders: [{ face: face(tank.unit), stars: tank.stars, note: "Main tank", items: tank.items.map(item) }],
      stats: STAT_ORDER.map((w) => ({ words: w, have: words.has(w) })),
    };
  }
  const b = ctx.boards["item-handout"];
  const carry = b && finalPiece(b, b.carryId);
  if (!b || !carry || carry.items.length === 0) return null;
  const label = boardLabel(b, PICTURE_WHAT.carry);
  if (show === "spread") {
    const others = b.final.pieces.filter((p) => p.unit.id !== b.carryId && p.unit.id !== b.tankId).slice(0, carry.items.length - 1);
    const units = [carry, ...others];
    return {
      kind: "items",
      show,
      label: `${PICTURE} · a recommended board's items, spread out`,
      alt: `${PICTURE}: the carry's items spread out, one each on ${list(units.map((p) => p.unit.name))}, instead of stacked on the carry.`,
      holders: units.map((p, i) => ({ face: face(p.unit), stars: p.stars, items: [item(carry.items[i])] })),
      stats: [],
    };
  }
  const words = [...new Set(carry.items.flatMap((i) => i.statWords ?? []))];
  return {
    kind: "items",
    show,
    label,
    alt: `${PICTURE}: ${carry.unit.name}, a recommended board's carry, holding ${list(carry.items.map((i) => i.name))}${show === "carry" && words.length ? `, which give ${list(words)}` : ""}.`,
    holders: [{ face: face(carry.unit), stars: carry.stars, note: "Carry", items: carry.items.map(item) }],
    stats: show === "carry" ? words.map((w) => ({ words: w, have: true })) : [],
  };
}

const ROWS = 4;
const COLS = 7;

/** Where the tank stands next to its carry, from the spaces our positioning rules give them (row 0 is the front): "right beside it", "just in front of it", "just behind it", or null when they do not touch. */
function tankPlace(carry: { row: number; col: number }, tank: { row: number; col: number }): string | null {
  if (!hexesTouch(carry, tank)) return carry.row > tank.row && Math.abs(carry.col - tank.col) <= 2 ? "in front of it" : null;
  if (tank.row === carry.row) return "right beside it";
  return tank.row < carry.row ? "just in front of it" : "just behind it";
}

/** Most trait badges a board picture lists (the game's list is longer; the picture keeps to what reads at its size). */
const BOARD_TRAITS = 6;

function resolveBoard(ctx: Context, spec: Extract<FigureSpec, { kind: "board" }>): FigureView | null {
  const b = spec.highlight === "melee-carry" ? ctx.boards["melee-carry"] : spec.step === "final" ? mainBoard(ctx) : (ctx.boards["board-stages"] ?? mainBoard(ctx));
  if (!b) return null;
  const pieces = spec.step === "early" ? b.early.pieces : spec.step === "mid" ? b.transition.pieces : b.final.pieces;
  const carryId = b.carryId;
  const tankId = b.tankId;
  const spaces = (rows: number[]) => rows.flatMap((row) => Array.from({ length: COLS }, (_, col) => ({ row, col })));
  let glow: { row: number; col: number }[] = [];
  let marked = new Set<string>();
  let what = "";
  let note: string | null = null;
  if (spec.highlight === "front") {
    glow = spaces([0, 1]);
    what = "the two front rows, nearest the enemy, are lit";
    note = "Lit: the front rows";
  }
  if (spec.highlight === "back") {
    glow = spaces([2, 3]);
    what = "the two back rows are lit";
    note = "Lit: the back rows";
  }
  if (spec.highlight === "carry" || spec.highlight === "tank") {
    // Before the carry or tank arrives, the early item holder or the dearest front-line unit stands in for it.
    const carry = spec.highlight === "carry";
    const named = pieces.find((p) => p.unit.id === (carry ? carryId : tankId));
    const standIn = carry
      ? pieces.find((p) => p.unit.id === b.holderId)
      : [...pieces].filter((p) => p.row <= 1 && !p.unit.ranged).sort((x, y) => y.unit.cost - x.unit.cost)[0];
    const piece = named ?? standIn;
    if (!piece) return null;
    marked = new Set([piece.unit.id]);
    const role = carry ? (named ? "carry" : "item holder") : named ? "main tank" : "front-line unit";
    what = `the ${role}, ${piece.unit.name}, is outlined in the ${piece.row <= 1 ? "front" : "back"} rows`;
    note = `Outlined: ${piece.unit.name}, the ${role}`;
  }
  if (spec.highlight === "carry-and-tank" || spec.highlight === "melee-carry") {
    // The finished board's carry and main tank, outlined together; "melee-carry" uses the board whose melee carry has its tank on a touching space.
    const pair = spec.highlight === "melee-carry" ? meleeCarryCover(b) : null;
    const carry = pair?.carry ?? finalPiece(b, carryId);
    const tank = pair?.tank ?? finalPiece(b, tankId);
    if (!carry || !tank || carry === tank || (spec.highlight === "melee-carry" && !pair)) return null;
    marked = new Set([carry.unit.id, tank.unit.id]);
    const where = tankPlace(carry, tank);
    what = `${carry.unit.name}, the ${carry.unit.ranged ? "carry" : "melee carry"}, and ${tank.unit.name}, the main tank${where ? ` ${where}` : ""}, are outlined`;
    note = `Outlined: the ${carry.unit.ranged ? "carry" : "melee carry"} and its tank${where ? ` ${where}` : ""}`;
  }
  if (spec.highlight === "weak-side") {
    const left = pieces.filter((p) => p.col < 3).length;
    const right = pieces.filter((p) => p.col > 3).length;
    const cols = left <= right ? [0, 1, 2] : [4, 5, 6];
    glow = Array.from({ length: ROWS }, (_, row) => cols.map((col) => ({ row, col }))).flat();
    what = `the ${left <= right ? "left" : "right"} side, with fewer units, is lit as the weak side`;
    note = "Lit: the weak side, with fewer units";
  }
  const stepWords = { early: "an early board", mid: "a board in the middle of the game", final: "a finished board" }[spec.step];
  const front = pieces.filter((p) => p.row <= 1).map((p) => p.unit.name);
  const back = pieces.filter((p) => p.row >= 2).map((p) => p.unit.name);
  const traits = spec.traits ? boardTraits(spec.step === "early" ? b.early.traits : spec.step === "mid" ? b.transition.traits : b.final.traits) : null;
  const on = traits?.filter((t) => t.tier !== "inactive") ?? [];
  const traitWords = traits
    ? on.length > 0
      ? ` Traits switched on: ${list(on.map((t) => `${t.trait.name} with ${t.count}`))}.`
      : " No trait is switched on yet."
    : "";
  return {
    kind: "board",
    label: boardLabel(b, spec.step === "final" ? PICTURE_WHAT.board : `a recommended board, ${spec.step === "early" ? "early" : "mid game"}`),
    alt: `${PICTURE}: ${stepWords} from a recommended board. Front rows: ${list(front) || "empty"}. Back rows: ${list(back) || "empty"}.${what ? ` ${what[0].toUpperCase()}${what.slice(1)}.` : ""}${traitWords}`,
    pieces: pieces.map((p) => ({ row: p.row, col: p.col, face: face(p.unit), stars: p.stars, marked: marked.has(p.unit.id) })),
    glow,
    note,
    ...(traits ? { traitList: traits } : {}),
  };
}

/**
 * A board step's traits for the picture, at most BOARD_TRAITS: the traits
 * that several units switch on first (in the game's trait-list order,
 * brightest first), then one-unit traits, then traits still off. The game
 * lists one-unit traits among the gold ones; a short list puts them after
 * the shared traits, which are what the picture is about. The situations'
 * picture (./scenario-scene) sorts its list the same way.
 */
export function boardTraits(rows: DemoTrait[]): { trait: FigureTrait; count: number; tier: TraitTier }[] {
  const rank = (t: DemoTrait) => (t.tier === "inactive" ? 2 : t.breakpoints[0] === 1 ? 1 : 0);
  return rows
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i)
    .slice(0, BOARD_TRAITS)
    .map(({ t }) => ({ trait: figureTrait(t), count: t.count, tier: t.tier }));
}

const ROUND_WORDS: Record<RoundKind, string> = {
  fight: "Fight a player",
  augment: "Augment",
  carousel: "Carousel",
  monster: "Monsters",
  encounter: "Opening",
};

/** Each round kind as a phrase for alt text, with its article ("an augment round", "a round against monsters"). */
export const ROUND_SPOKEN: Record<RoundKind, string> = {
  fight: "a fight against a player",
  augment: "an augment round",
  carousel: "a carousel round",
  monster: "a round against monsters",
  encounter: "the opening encounter",
};

function resolveStages(stage: string, focus?: StageFocus): FigureView {
  const rounds = stageRounds(stage);
  const kinds = [...new Set(rounds.map((r) => r.kind))];
  const now = rounds.find((r) => r.when === "now")!;
  return {
    kind: "stages",
    label: PICTURE,
    alt: `${PICTURE}: the stage tracker at ${stage}, stage ${stage.split("-")[0]} round ${stage.split("-")[1]}, ${ROUND_SPOKEN[now.kind]}. The stage's rounds: ${list(rounds.map((r) => `${r.name} ${ROUND_SPOKEN[r.kind].replace(/^(an?|the) /, "")}`))}.`,
    stage,
    rounds,
    legend: kinds.map((kind) => ({ kind, word: ROUND_WORDS[kind], focus: kind === focus })),
  };
}

/** Example gold for the income and growth pictures (made up, labelled so). */
const EXAMPLE_HELD = 30;
const GROWTH_START = 10;
const GROWTH_ROUNDS = 5;

function resolveGold(spec: Extract<FigureSpec, { kind: "gold" }>): FigureView {
  if (spec.show === "interest") {
    const gold = spec.gold!;
    const interest = interestOn(gold);
    const stepCount = rules.maxInterest / rules.interestPerStep;
    return {
      kind: "gold",
      show: "interest",
      label: EXAMPLE_NUMBERS,
      alt: `${PICTURE}: holding ${gold} gold earns +${interest} interest, ${rules.interestPerStep} for every ${rules.interestPerGold} gold, up to +${rules.maxInterest} at ${rules.maxInterestGold} gold.`,
      gold,
      interest,
      steps: Array.from({ length: stepCount }, (_, i) => ({ at: (i + 1) * rules.interestPerGold, lit: gold >= (i + 1) * rules.interestPerGold })),
    };
  }
  if (spec.show === "income") {
    const interest = interestOn(EXAMPLE_HELD);
    const rows = [
      { word: "Round income", gold: rules.baseIncome },
      { word: `Interest on ${EXAMPLE_HELD} gold`, gold: interest },
      { word: `Streak of ${rules.streakStep1Length}`, gold: rules.streakStep1Gold },
      { word: "Won the fight", gold: rules.pvpWinGold },
    ];
    return {
      kind: "gold",
      show: "income",
      label: EXAMPLE_NUMBERS,
      alt: `${PICTURE}: one round's gold: ${list(rows.map((r) => `${r.word.toLowerCase()} +${r.gold}`))}, ${rows.reduce((s, r) => s + r.gold, 0)} gold in all.`,
      rows,
      total: rows.reduce((s, r) => s + r.gold, 0),
    };
  }
  const saved: number[] = [];
  const interest: number[] = [];
  let gold = GROWTH_START;
  for (let i = 0; i < GROWTH_ROUNDS; i++) {
    const earned = interestOn(gold);
    interest.push(earned);
    gold += rules.baseIncome + earned;
    saved.push(gold);
  }
  const total = interest.reduce((s, n) => s + n, 0);
  return {
    kind: "gold",
    show: "growth",
    label: EXAMPLE_NUMBERS,
    alt: `${PICTURE}: saving from ${GROWTH_START} gold for ${GROWTH_ROUNDS} rounds grows it to ${gold}, earning +${total} interest on the way; spending it all each round earns no interest.`,
    start: GROWTH_START,
    saved,
    interest,
  };
}

function resolveLevel(ctx: Context, level: number): FigureView {
  const need = xpToNext(level);
  const row = ctx.lookup.shopOdds()?.[level - 1];
  const odds = row ? percents(row) : null;
  return {
    kind: "level",
    label: PICTURE,
    alt: `${PICTURE}: level ${level}, so ${level} units can fight on the board${odds ? `; the shop's odds at this level: ${list(odds.map((p, i) => `${p}% ${costWords(i + 1)}`))}` : ""}.`,
    level,
    maxLevel: rules.maxLevel,
    xp: { have: 0, need },
    odds,
  };
}

function resolveOdds(ctx: Context, levels: number[], cost?: number): FigureView | null {
  const table = ctx.lookup.shopOdds();
  if (!table) return null;
  const rows = levels.filter((l) => table[l - 1]).map((level) => ({ level, percents: percents(table[level - 1]) }));
  if (rows.length === 0) return null;
  return {
    kind: "odds",
    label: PICTURE,
    alt: cost
      ? `${PICTURE}: how often ${costWords(cost)} units show up in the shop: ${list(rows.map((r) => `${r.percents[cost - 1]}% at level ${r.level}`))}.`
      : `${PICTURE}: the shop odds ${rows.length > 1 ? "at levels " : "at level "}${list(rows.map((r) => String(r.level)))}: ${rows.map((r) => `level ${r.level}, ${list(r.percents.map((p, i) => `${p}% ${costWords(i + 1)}`))}`).join("; ")}.`,
    rows,
    cost: cost ?? null,
  };
}

function resolveStreak(results: string): FigureView {
  const list_ = [...results].map((c): FightResult => (c === "W" ? "win" : "loss"));
  const streak = streakOf(list_);
  const gold = streakGold(streak.length);
  const lit = STREAK_STEPS.findLastIndex((s) => streak.length >= s.from);
  const kindWord = streak.kind === "win" ? "win" : "loss";
  return {
    kind: "streak",
    label: EXAMPLE_NUMBERS,
    alt: `${PICTURE}: rounds ${list_.map((r) => (r === "win" ? "won" : "lost")).join(", ")}. ${
      gold > 0 ? `That ends on a ${streak.length}-${kindWord} streak, which pays +${gold} gold a round.` : streak.length >= 2 ? `A ${streak.length}-${kindWord} streak pays no streak gold yet.` : "No streak, so no streak gold."
    }`,
    results: list_,
    streakKind: streak.kind,
    length: streak.length,
    gold,
    steps: STREAK_STEPS.map((s, i) => ({ words: stepLengths(i), gold: s.gold, lit: i === lit })),
  };
}

/** Made-up health for the lobby picture, one per player, highest first. */
const LOBBY_HEALTH = [86, 74, 68, 61, 52, 40, 27, 12];

function resolveHealth(ctx: Context, spec: Extract<FigureSpec, { kind: "health" }>): FigureView | null {
  const screen = toDemoScreen(ctx.lookup);
  const pictures = screen?.players.map((p) => p.picture) ?? [];
  const youAt = 2;
  if (spec.show === "lobby") {
    const players = LOBBY_HEALTH.slice(0, rules.players).map((health, i) => ({
      name: i === youAt ? "You" : `Player ${i < youAt ? i + 2 : i + 1}`,
      health,
      you: i === youAt,
      picture: pictures[i] ?? null,
    }));
    return {
      kind: "health",
      show: "lobby",
      label: EXAMPLE_NUMBERS,
      alt: `${PICTURE}: the player list, ${rules.players} players by health, from ${players[0].health} down to ${players[players.length - 1].health}; you have ${players[youAt].health}.`,
      players,
    };
  }
  if (spec.show === "places") {
    return {
      kind: "health",
      show: "places",
      label: PICTURE,
      alt: `${PICTURE}: finishing places 1st to ${rules.players}th; the top ${rules.topPlacementCutoff} are lit as a good game.`,
      players: Array.from({ length: rules.players }, (_, i) => ({ place: i + 1, you: i === youAt, picture: pictures[i] ?? null })),
      cutoff: rules.topPlacementCutoff,
    };
  }
  const stage = spec.stage!;
  const survivors = spec.survivors!;
  const b = mainBoard(ctx);
  const enemies = (b?.final.pieces ?? []).slice(0, survivors).map((p) => ({ face: face(p.unit), stars: p.stars }));
  const damage = lossDamage(stage, survivors);
  const before = spec.health ?? rules.startingHealth;
  const bar = healthBar(before, damage);
  return {
    kind: "health",
    show: "loss",
    label: EXAMPLE_NUMBERS,
    alt: `${PICTURE}: a loss in stage ${stage} with ${survivors} enemy unit${survivors > 1 ? "s" : ""} left standing costs ${stageBaseDamage(stage)} plus ${survivors} × ${rules.playerDamagePerUnit}, ${damage} health in all, taking ${before} health down to ${bar.after}${bar.after === 0 ? ", which knocks you out" : ""}.`,
    stage,
    base: stageBaseDamage(stage),
    perUnit: rules.playerDamagePerUnit,
    survivors: enemies,
    damage,
    before,
    bar,
  };
}

/** A health bar measured against the starting health: what is left and the chunk one loss takes, each as a share (0 to 1) of the full bar. */
export type HealthBar = { max: number; after: number; kept: number; lost: number };

/** The loss picture's bar: full is the starting health, so 20 health reads as a short bar however much of it the fight takes. */
export function healthBar(before: number, damage: number, max: number = rules.startingHealth): HealthBar {
  const start = Math.min(Math.max(before, 0), max);
  const after = Math.max(0, start - damage);
  return { max, after, kept: after / max, lost: (start - after) / max };
}

const KIND_WORDS: Record<AugmentCardView["kind"], string> = { economy: "Economy", combat: "Combat", item: "Item", trait: "Trait", direction: "Team plan" };

/** Whether a card is the one an offer entry names: its kind, or for an economy card what it pays in. */
export const offerMatches = (card: Pick<AugmentCardView, "kind" | "pays">, entry: OfferCard): boolean =>
  card.kind === "economy" ? card.pays === entry : card.kind === entry;

/**
 * Example cards from the lesson's augment moments; with a round, only the
 * moments at that round, so every card can appear there. With an offer (the
 * moment's own, beside the kinds picture), one card per entry in its order,
 * all of one tier (a real offer is three cards of one tier): the first tier,
 * in moment order, that has a card for every entry.
 */
function resolveAugments(ctx: Context, show: AugmentsShow, round?: string, offer?: readonly OfferCard[]): FigureView | null {
  const view = lessonAugmentView(ctx.setNumber, ctx.lookup);
  if (!view?.real) return null;
  const situations = round ? view.situations.filter((s) => s.facts?.round === round) : view.situations;
  const all = situations.flatMap((s) => Object.values(s.offers).flat() as AugmentCardView[]);
  let cards: AugmentCardView[] = [];
  if (offer) {
    const pool = [...all, ...situations.flatMap((s) => s.quiz?.offer ?? [])];
    const tiers = [...new Set(pool.map((c) => c.tier))];
    for (const tier of tiers) {
      const picked = offer.map((entry) => pool.find((c) => c.tier === tier && offerMatches(c, entry)));
      if (picked.every(Boolean)) {
        cards = picked as AugmentCardView[];
        break;
      }
    }
  } else if (show === "kinds") {
    const first = situations[0];
    if (!first) return null;
    cards = (Object.values(first.offers) as AugmentCardView[][]).map((slot) => cardAt(slot, 0));
  } else {
    const seen = new Set<string>();
    cards = all.filter((c) => c.kind === "economy" && c.pays && !seen.has(c.pays) && seen.add(c.pays)).slice(0, 3);
  }
  if (cards.length < 2) return null;
  const kindOf = (c: AugmentCardView) => (c.kind === "economy" && c.pays ? `Economy · ${c.pays === "xp" ? "experience" : c.pays}` : KIND_WORDS[c.kind]);
  return {
    kind: "augments",
    label: PICTURE,
    alt: `${PICTURE}: ${cards.length} augments: ${list(cards.map((c) => `${c.name} (${kindOf(c).toLowerCase()})`))}.`,
    cards: cards.map((c) => ({ name: c.name, tier: c.tier, imageUrl: c.imageUrl, kind: kindOf(c), short: c.short })),
  };
}

/**
 * The plain props for one card's figure, or null when the current set
 * cannot fill it (the card then shows its text alone). A worked situation
 * passes its own moment (`scene`), so a figure that depends on the board
 * (a recipe for the components waiting) draws that moment's board, not a
 * fixed example board.
 */
export function resolveFigure(spec: FigureSpec, scene?: FigureScene): FigureView | null {
  if (spec.kind === "checklist") {
    const ticked = new Set(spec.ticked ?? []);
    return {
      kind: "checklist",
      label: null,
      alt: `${spec.title}: ${spec.items.map((t, i) => `${t}${ticked.has(i) ? " (ticked)" : ""}`).join("; ")}.`,
      title: spec.title,
      items: spec.items.map((text, i) => ({ text, ticked: ticked.has(i) })),
    };
  }
  if (spec.kind === "stages") return resolveStages(spec.stage, spec.focus);
  if (spec.kind === "gold") return resolveGold(spec);
  if (spec.kind === "streak") return resolveStreak(spec.results);
  const ctx = context();
  if (!ctx) return null;
  switch (spec.kind) {
    case "units":
      return resolveUnits(ctx, spec);
    case "starup":
      return resolveStarup(ctx, spec.stars);
    case "bench":
      return resolveBench(ctx, spec.show);
    case "shop":
      return resolveShop(ctx, spec.show, spec.level);
    case "trait":
      return resolveTrait(ctx, spec.show, scene);
    case "recipe":
      return resolveRecipe(ctx, spec.item, scene);
    case "items":
      return resolveItems(ctx, spec.show);
    case "board":
      return resolveBoard(ctx, spec);
    case "level":
      return resolveLevel(ctx, spec.level);
    case "odds":
      return resolveOdds(ctx, spec.levels, spec.cost);
    case "health":
      return resolveHealth(ctx, spec);
    case "augments":
      return resolveAugments(ctx, spec.show, spec.round, spec.offer);
  }
}
