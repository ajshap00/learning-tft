// Card figures: the small picture on a reading card of a lesson's idea step
// (docs/lesson-content.md, "Card figures"). A section may carry one `figure`
// spec in its JSON. A spec says WHAT KIND of picture and which rule picks
// its contents (a cost, a step of the example board, a level), never a unit,
// item, trait or augment by name, so a figure survives a new set. This file
// holds the spec types and the pure check the lesson loader runs; the
// server-side resolver (./figure-resolve) turns a spec into plain props from
// the set data. Safe to import from server and client code.
import rules from "@/data/rules.json";

/** Every figure kind, in the order the guide lists them. */
export const FIGURE_KINDS = [
  "units",
  "starup",
  "bench",
  "shop",
  "trait",
  "recipe",
  "items",
  "board",
  "stages",
  "gold",
  "level",
  "odds",
  "streak",
  "health",
  "augments",
  "checklist",
] as const;
export type FigureKind = (typeof FIGURE_KINDS)[number];

/** The choices of each kind's enum parameters (the test resolves every one on the current set). */
export const FIGURE_CHOICES = {
  units: {
    pick: ["costs", "carry-and-tank", "roles", "damage-types", "front-line", "back-line", "upgraded-vs-dearer", "board"],
    show: ["pool"],
  },
  starup: { stars: [2, 3] },
  bench: { show: ["pairs", "sell"] },
  shop: { show: ["row", "buttons", "upgrade"] },
  trait: { show: ["members", "bench", "ladder"] },
  recipe: { item: ["carry", "tank", "opening", "emblem", "special"] },
  items: { show: ["stacked", "spread", "carry", "tank", "holder", "components"] },
  board: {
    step: ["early", "mid", "final"],
    highlight: ["none", "front", "back", "carry", "tank", "weak-side", "carry-and-tank", "melee-carry"],
  },
  gold: { show: ["income", "interest", "growth"] },
  health: { show: ["lobby", "loss", "places"] },
  augments: { show: ["kinds", "economy"] },
} as const;

/**
 * The cards a worked moment's offer can name, for an augments figure with
 * show "kinds" and an `offer` (the moment's own offer): a card kind, or for economy cards what it pays in (the same
 * words as lib/lessons/augment-choice AUGMENT_KINDS and PAYS; a test keeps
 * them equal). The picture draws one real card per entry, in this order.
 */
export const OFFER_CARDS = ["combat", "item", "trait", "direction", "gold", "xp", "rerolls", "units"] as const;
export type OfferCard = (typeof OFFER_CARDS)[number];

type Of<K extends keyof typeof FIGURE_CHOICES, P extends string> = P extends keyof (typeof FIGURE_CHOICES)[K]
  ? (typeof FIGURE_CHOICES)[K][P] extends readonly (infer T)[]
    ? T
    : never
  : never;

export type UnitsPick = Of<"units", "pick">;
export type BenchShow = Of<"bench", "show">;
export type ShopShow = Of<"shop", "show">;
export type TraitShow = Of<"trait", "show">;
export type RecipeItem = Of<"recipe", "item">;
export type ItemsShow = Of<"items", "show">;
export type BoardStep = Of<"board", "step">;
export type BoardHighlight = Of<"board", "highlight">;
export type GoldShow = Of<"gold", "show">;
export type HealthShow = Of<"health", "show">;
export type AugmentsShow = Of<"augments", "show">;

/** Round kinds a stage strip can point at (lib/game/stage-rounds). */
export const STAGE_FOCUS = ["fight", "augment", "carousel", "monster"] as const;
export type StageFocus = (typeof STAGE_FOCUS)[number];

export type FigureSpec =
  | { kind: "units"; pick: UnitsPick; show?: "pool" }
  | { kind: "starup"; stars: 2 | 3 }
  | { kind: "bench"; show: BenchShow }
  | { kind: "shop"; show: ShopShow; level?: number }
  | { kind: "trait"; show: TraitShow }
  | { kind: "recipe"; item: RecipeItem }
  | { kind: "items"; show: ItemsShow }
  | { kind: "board"; step: BoardStep; highlight: BoardHighlight; traits?: true }
  | { kind: "stages"; stage: string; focus?: StageFocus }
  | { kind: "gold"; show: GoldShow; gold?: number }
  | { kind: "level"; level: number }
  | { kind: "odds"; levels: number[]; cost?: number }
  | { kind: "streak"; results: string }
  | { kind: "health"; show: HealthShow; stage?: number; survivors?: number; health?: number }
  | { kind: "augments"; show: AugmentsShow; round?: string; offer?: OfferCard[] }
  | { kind: "checklist"; title: string; items: string[]; ticked?: number[] };

/** Limits for a checklist's own words (it is lesson text, so the loader also fills its placeholders). */
export const CHECKLIST_LIMITS = { titleWords: 6, itemWords: 12, items: { min: 2, max: 6 } } as const;

/** Most gold an interest picture may show (enough to show the top interest step and a little past it). */
export const MAX_FIGURE_GOLD = 80;
/** Most rounds a streak picture shows. */
export const MAX_STREAK_ROUNDS = 10;
/** Stages a loss can be pictured in (the damage table in data/rules.json). */
const DAMAGE_STAGES = rules.playerDamageBaseByStage.length;
/** Most enemy units left standing a loss picture may show (a full late board). */
export const MAX_SURVIVORS = rules.maxLevel;
/** Highlights that outline the finished board's carry and its tank together (early boards have neither yet). */
export const FINAL_ONLY_HIGHLIGHTS: readonly BoardHighlight[] = ["carry-and-tank", "melee-carry"];

const PARAMS: Record<FigureKind, { required: string[]; optional: string[] }> = {
  units: { required: ["pick"], optional: ["show"] },
  starup: { required: ["stars"], optional: [] },
  bench: { required: ["show"], optional: [] },
  shop: { required: ["show"], optional: ["level"] },
  trait: { required: ["show"], optional: [] },
  recipe: { required: ["item"], optional: [] },
  items: { required: ["show"], optional: [] },
  board: { required: ["step", "highlight"], optional: ["traits"] },
  stages: { required: ["stage"], optional: ["focus"] },
  gold: { required: ["show"], optional: ["gold"] },
  level: { required: ["level"], optional: [] },
  odds: { required: ["levels"], optional: ["cost"] },
  streak: { required: ["results"], optional: [] },
  health: { required: ["show"], optional: ["stage", "survivors", "health"] },
  augments: { required: ["show"], optional: ["round", "offer"] },
  checklist: { required: ["title", "items"], optional: ["ticked"] },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/**
 * Check one raw figure spec and return it typed. `fail` throws with the
 * lesson's name; `text` resolves a checklist's placeholders the way the
 * loader resolves every lesson line. Unknown kinds, unknown keys, missing
 * keys and values outside a kind's choices all fail, so a typo in a lesson
 * file fails the lesson test instead of drawing an empty card.
 */
export function validateFigure(raw: unknown, at: string, fail: (problem: string) => never, text: (value: unknown, field: string) => string): FigureSpec {
  if (!isRecord(raw)) return fail(`"${at}" must be an object`);
  const kind = raw.kind as FigureKind;
  if (!FIGURE_KINDS.includes(kind)) return fail(`"${at}.kind" must be one of ${FIGURE_KINDS.join(", ")}`);
  const params = PARAMS[kind];
  for (const key of Object.keys(raw)) {
    if (key !== "kind" && !params.required.includes(key) && !params.optional.includes(key)) fail(`"${at}" has an unknown key "${key}" for a ${kind} figure`);
  }
  for (const key of params.required) if (raw[key] === undefined) fail(`"${at}.${key}" is required for a ${kind} figure`);

  const choice = <T>(key: string, choices: readonly T[]): T => {
    const value = raw[key] as T;
    if (!choices.includes(value)) fail(`"${at}.${key}" must be one of ${choices.join(", ")}`);
    return value;
  };
  const C = FIGURE_CHOICES;
  switch (kind) {
    case "units": {
      const pick = choice("pick", C.units.pick);
      if (raw.show !== undefined) {
        choice("show", C.units.show);
        if (pick !== "costs") fail(`"${at}.show" "pool" goes only with pick "costs"`);
      }
      return raw.show === undefined ? { kind, pick } : { kind, pick, show: "pool" };
    }
    case "starup":
      return { kind, stars: choice("stars", C.starup.stars) };
    case "bench":
      return { kind, show: choice("show", C.bench.show) };
    case "shop": {
      const show = choice("show", C.shop.show);
      if (raw.level === undefined) return { kind, show };
      if (show !== "buttons") fail(`"${at}.level" goes only with show "buttons"`);
      if (!isWhole(raw.level, 1, rules.maxLevel)) fail(`"${at}.level" must be a whole number from 1 to ${rules.maxLevel}`);
      return { kind, show, level: raw.level as number };
    }
    case "trait":
      return { kind, show: choice("show", C.trait.show) };
    case "recipe":
      return { kind, item: choice("item", C.recipe.item) };
    case "items":
      return { kind, show: choice("show", C.items.show) };
    case "board": {
      const step = choice("step", C.board.step);
      const highlight = choice("highlight", C.board.highlight);
      if (FINAL_ONLY_HIGHLIGHTS.includes(highlight) && step !== "final") fail(`"${at}.highlight" "${highlight}" goes only with step "final"`);
      if (raw.traits === undefined) return { kind, step, highlight };
      if (raw.traits !== true) fail(`"${at}.traits" must be true (or left out)`);
      return { kind, step, highlight, traits: true };
    }
    case "stages": {
      const stage = raw.stage;
      const match = typeof stage === "string" ? /^(\d+)-(\d+)$/.exec(stage) : null;
      const stageNumber = match ? Number(match[1]) : 0;
      const round = match ? Number(match[2]) : 0;
      const rounds = stageNumber === 1 ? rules.stageOneRounds : Math.max(rules.monsterRound, rules.carouselRound);
      if (!match || stageNumber < 1 || stageNumber > DAMAGE_STAGES || round < 1 || round > rounds) {
        fail(`"${at}.stage" must be a stage-round such as "3-2" (stages 1 to ${DAMAGE_STAGES}, rounds the stage has)`);
      }
      if (raw.focus === undefined) return { kind, stage: stage as string };
      return { kind, stage: stage as string, focus: choice("focus", STAGE_FOCUS) };
    }
    case "gold": {
      const show = choice("show", C.gold.show);
      if (raw.gold !== undefined && !isWhole(raw.gold, 0, MAX_FIGURE_GOLD)) fail(`"${at}.gold" must be a whole number from 0 to ${MAX_FIGURE_GOLD}`);
      if (raw.gold !== undefined && show !== "interest") fail(`"${at}.gold" goes only with show "interest"`);
      if (show === "interest" && raw.gold === undefined) fail(`"${at}.gold" is required with show "interest"`);
      return raw.gold === undefined ? { kind, show } : { kind, show, gold: raw.gold as number };
    }
    case "level":
      if (!isWhole(raw.level, 1, rules.maxLevel)) fail(`"${at}.level" must be a whole number from 1 to ${rules.maxLevel}`);
      return { kind, level: raw.level as number };
    case "odds": {
      const levels = raw.levels;
      if (!Array.isArray(levels) || levels.length < 1 || levels.length > 4 || !levels.every((l) => isWhole(l, 1, rules.maxLevel))) {
        fail(`"${at}.levels" must list 1 to 4 levels from 1 to ${rules.maxLevel}`);
      }
      if (new Set(levels as number[]).size !== (levels as number[]).length) fail(`"${at}.levels" lists a level twice`);
      if (raw.cost !== undefined && !isWhole(raw.cost, rules.minUnitCost, rules.maxUnitCost)) fail(`"${at}.cost" must be a cost from ${rules.minUnitCost} to ${rules.maxUnitCost}`);
      const sorted = [...(levels as number[])].sort((a, b) => a - b);
      return raw.cost === undefined ? { kind, levels: sorted } : { kind, levels: sorted, cost: raw.cost as number };
    }
    case "streak": {
      const results = raw.results;
      if (typeof results !== "string" || !new RegExp(`^[WL]{1,${MAX_STREAK_ROUNDS}}$`).test(results)) {
        fail(`"${at}.results" must be 1 to ${MAX_STREAK_ROUNDS} rounds written as W (win) and L (loss), such as "WWLWW"`);
      }
      return { kind, results: results as string };
    }
    case "health": {
      const show = choice("show", C.health.show);
      if (show === "loss") {
        if (!isWhole(raw.stage, 1, DAMAGE_STAGES)) fail(`"${at}.stage" must be a stage from 1 to ${DAMAGE_STAGES}`);
        if (!isWhole(raw.survivors, 1, MAX_SURVIVORS)) fail(`"${at}.survivors" must be a whole number from 1 to ${MAX_SURVIVORS}`);
        const loss = { kind, show, stage: raw.stage as number, survivors: raw.survivors as number } as const;
        if (raw.health === undefined) return loss;
        if (!isWhole(raw.health, 1, rules.startingHealth)) fail(`"${at}.health" must be a whole number from 1 to ${rules.startingHealth}`);
        return { ...loss, health: raw.health as number };
      }
      if (raw.stage !== undefined || raw.survivors !== undefined || raw.health !== undefined) fail(`"${at}.stage", "survivors" and "health" go only with show "loss"`);
      return { kind, show };
    }
    case "augments": {
      // A worked moment at an augment round shows only cards that can appear at that round.
      // With an offer, the kinds picture draws the moment's own offer: one card per entry, all at that round.
      const show = choice("show", C.augments.show);
      if (raw.offer !== undefined && (show !== "kinds" || raw.round === undefined)) fail(`"${at}.offer" goes only with show "kinds" and a round`);
      if (raw.round === undefined) return { kind, show };
      const round = choice("round", rules.augmentRounds.match(/\d+-\d+/g) ?? []);
      if (raw.offer === undefined) return { kind, show, round };
      const offer = raw.offer;
      if (!Array.isArray(offer) || offer.length < 2 || offer.length > 3 || new Set(offer).size !== offer.length || offer.some((o) => !OFFER_CARDS.includes(o as OfferCard))) {
        fail(`"${at}.offer" must list 2 or 3 different cards from ${OFFER_CARDS.join(", ")}`);
      }
      return { kind, show, round, offer: offer as OfferCard[] };
    }
    case "checklist": {
      const L = CHECKLIST_LIMITS;
      const words = (value: string) => value.trim().split(/\s+/).length;
      const title = text(raw.title, `${at}.title`);
      if (words(title) > L.titleWords) fail(`"${at}.title" must be at most ${L.titleWords} words`);
      const list = raw.items;
      if (!Array.isArray(list) || list.length < L.items.min || list.length > L.items.max) fail(`"${at}.items" must list ${L.items.min} to ${L.items.max} lines`);
      const items = (list as unknown[]).map((item, i) => {
        const line = text(item, `${at}.items[${i}]`);
        if (words(line) > L.itemWords) fail(`"${at}.items[${i}]" must be at most ${L.itemWords} words`);
        return line;
      });
      if (raw.ticked === undefined) return { kind, title, items };
      const ticked = raw.ticked;
      if (!Array.isArray(ticked) || !ticked.every((n) => isWhole(n, 0, items.length - 1)) || new Set(ticked).size !== ticked.length) {
        fail(`"${at}.ticked" must list positions in "items" (0 to ${items.length - 1}), each once`);
      }
      return { kind, title, items, ticked: [...(ticked as number[])].sort((a, b) => a - b) };
    }
  }
}

/** The lesson text a figure carries (a checklist's title and lines), for the wording tests; empty for picture kinds. */
export function figureText(spec: FigureSpec | undefined): string[] {
  return spec?.kind === "checklist" ? [spec.title, ...spec.items] : [];
}
