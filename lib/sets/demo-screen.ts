import rules from "@/data/rules.json";
import { getExampleBoards } from "@/lib/boards";
import { offeredAt, pickExample, type ExampleBoard, type ExampleNeed, type ExamplePiece, type ExampleStepId } from "@/lib/boards/examples";
import { generateLayout, layoutUnit } from "@/lib/boards/positioning";
import { rollShop, seededRng, shopOddsFor, xpToNextLevel, type SandboxKit } from "@/lib/game/sandbox";
import { stageRounds, withResults, type StageRound } from "@/lib/game/stage-rounds";
import { tacticianPictures } from "@/lib/player/companion";
import { companionsFile } from "@/lib/player/companions-file";
import { getCatalog, RANGED_FROM, toUnitView, type ItemView, type UnitView } from "./catalog";
import type { SetLookup, SetUnit } from "./lookup";
import { traitRows, type DemoTrait } from "./trait-rows";

export { traitRows, type DemoTrait };

/**
 * The game screen picture (the cheat sheet, the look-around lessons) and the
 * free practice round's start: one moment partway through a saved
 * recommended board's game (lib/boards/examples), never a board composed
 * here. The board is the saved board's mid step (`ExampleBoard.mid`: the
 * board as its own stage walk on /boards has it at that round and level,
 * lib/boards/example-steps `boardAt`), and everything else agrees with it:
 * the stage is the round after the board reaches that level, the experience
 * is what the rounds since then give, the streak is the won fights drawn on
 * the stage bar, the trait list is counted from the board, the shop is drawn
 * with the level's odds, the bench holds the next unit the walk adds and a
 * second copy of the board's cheapest 1-star units, and the item storage
 * holds the parts of the carry's and tank's saved items not built yet. Only
 * the gold, the shop's offers, the clock and the other players are made up.
 *
 * A set with no saved boards falls back to `madeUpExampleBoard`, the old
 * made-up board picked by cost, range and shared traits, labelled "Example
 * board" wherever it shows. It is an illustration: it never comes from a live game.
 */
export type DemoBoardUnit = { unit: UnitView; row: number; col: number; stars: number; items: ItemView[] };

export type DemoPlayer = {
  name: string;
  health: number;
  you: boolean;
  level: number;
  /** A generic tactician picture (data/companions.json), or null: a plain ringed circle. */
  picture: string | null;
  /** The player you fight next (crossed swords under their health). */
  next: boolean;
};

export type DemoScreen = {
  /** The board the moment comes from: its name and whether it is a saved recommended board or the made-up fallback. */
  from: { boardId: string; name: string; madeUp: boolean };
  stage: string;
  /** One entry per round of the shown stage, from data/rules.json. */
  rounds: StageRound[];
  /** Seconds left on the round's clock. */
  seconds: number;
  level: number;
  /** Experience towards the next level. */
  xp: { have: number; need: number };
  /** Shop odds at this level, one share per cost (index 0 = cost 1), from the set's saved odds. */
  odds: number[];
  gold: number;
  /** The streak pill's count (the won fights drawn on the stage bar; lost ones with `streakKind` "loss"). */
  winStreak: number;
  /** Left out: a win streak. A practice round's frame on low health shows a loss streak (lib/game/practice-frame). */
  streakKind?: "win" | "loss";
  board: DemoBoardUnit[];
  bench: UnitView[];
  shop: UnitView[];
  traits: DemoTrait[];
  /** What waits in the item storage, the column at the far left. */
  itemBench: ItemView[];
  /** Trait icons by trait id, for the trait names on shop cards. */
  traitIcons: Record<string, string | null>;
  players: DemoPlayer[];
  costs: { xp: number; reroll: number };
};

/** The made-up numbers on the picture: nothing in the board data says them. */
const SCENE = {
  seconds: 21,
  /** Gold held: 3 interest (data/rules.json, 1 per 10). */
  gold: 32,
  /** Seed for the shop draw, so the picture is the same every time. */
  shopSeed: 18,
  /** Health of the eight players, highest first; `youAt` is the player's place in that list. */
  health: [94, 88, 81, 72, 66, 51, 38, 17],
  youAt: 2,
  /** The other players' levels, in the same order (yours is the board's). */
  levels: [7, 6, 6, 6, 5, 6, 5, 4],
  /** Units on the bench waiting for a third copy: one copy each of this many of the board's cheapest 1-star units. */
  pairs: 2,
} as const;

/** Trait rows the game screen shows (the practice round's trait list uses the same limit). */
const SCREEN_TRAITS = 7;

/**
 * The game screen's board: a general example whose trait list the practice
 * round can recount exactly (it counts each unit's own traits only, so no
 * emblem or trait bonus may change the mid board's count), with the carry and
 * the tank on the mid board and no empty team space.
 */
export const GAME_SCREEN_NEED: ExampleNeed = {
  says: "a board whose mid step fills its level and holds the carry and the tank, the tank in front of the carry, and whose trait count needs no emblems or bonuses",
  test: (b) => {
    if (b.mid.pieces.length !== b.midLevel) return false;
    const units = b.mid.pieces.map((p) => p.unit);
    const plain = traitRows(units, b.mid.traits, b.mid.traits.flatMap((t) => t.members), b.mid.traits.length + 1);
    const key = (rows: DemoTrait[]) => rows.map((t) => `${t.id}:${t.count}`).sort().join(",");
    const carry = b.mid.pieces.find((p) => p.unit.id === b.carryId);
    const tank = b.mid.pieces.find((p) => p.unit.id === b.tankId);
    return Boolean(carry && tank && tank.row < carry.row) && key(plain) === key(b.mid.traits);
  },
};

/** The saved boards as example boards, or (only when the set has none) the made-up fallback. */
export function teachingBoards(lookup: SetLookup): ExampleBoard[] {
  const saved = getExampleBoards(lookup.setNumber);
  if (saved.length > 0) return saved;
  const madeUp = madeUpExampleBoard(lookup);
  return madeUp ? [madeUp] : [];
}

/** The old made-up scene, kept only for `madeUpExampleBoard`: its level, its units' most front and back, and their highest cost. */
const MADE_UP = {
  level: 6,
  most: 5,
  maxCost: 4,
} as const;

/**
 * Picks the team: the trait whose members give the most balanced line-up
 * (melee units for the front, ranged for the back), topped up with units
 * that share a trait with it.
 */
function pickTeam(lookup: SetLookup, size: number): SetUnit[] {
  // One form per unit, so the same unit never stands twice under different forms.
  const shown = new Set(getCatalog(lookup).units.map((u) => u.id));
  const pool = lookup.setUnits().filter((u) => shown.has(u.id) && u.cost <= MADE_UP.maxCost && u.imageUrl);
  const isRanged = (u: SetUnit) => (u.range ?? 1) >= RANGED_FROM;
  let best: SetUnit[] = [];
  let bestScore = -1;
  for (const trait of lookup.setTraits()) {
    if (Math.max(...trait.breakpoints) < 2) continue;
    const members = pool.filter((u) => u.traits.includes(trait.id)).slice(0, size);
    const score = Math.min(members.filter(isRanged).length, members.filter((u) => !isRanged(u)).length) * 10 + members.length;
    if (score > bestScore) {
      best = members;
      bestScore = score;
    }
  }
  const team = [...best];
  const sharesTrait = (u: SetUnit) => team.some((t) => t.traits.some((id) => u.traits.includes(id)));
  for (const wantRanged of [false, true]) {
    for (const unit of pool) {
      if (team.length >= size) break;
      const have = team.filter((t) => isRanged(t) === wantRanged).length;
      if (have >= Math.ceil(size / 2) || team.includes(unit) || isRanged(unit) !== wantRanged) continue;
      if (sharesTrait(unit)) team.push(unit);
    }
  }
  for (const unit of pool) {
    if (team.length >= size) break;
    if (!team.includes(unit)) team.push(unit);
  }
  return team;
}

/**
 * What the practice round needs from the set (plain values for the browser):
 * the units the shop can offer (pictured, cost 1 to 5), traits, recipes and
 * parts, the rules from data/rules.json and the shop odds from the game files.
 */
export function toSandboxKit(lookup: SetLookup): SandboxKit {
  const catalog = getCatalog(lookup);
  return {
    units: catalog.units.filter((u) => (u.portraitUrl || u.splashUrl) && u.cost >= rules.minUnitCost && u.cost <= rules.maxUnitCost),
    traits: catalog.traits,
    recipes: catalog.recipes.filter((item) => item.imageUrl),
    components: catalog.components.filter((item) => item.imageUrl),
    rules: {
      rerollCost: rules.rerollCost,
      xpCost: rules.xpCost,
      xpPerBuy: rules.xpPerBuy,
      shopSize: rules.shopSize,
      itemsPerUnit: rules.itemsPerUnit,
      copiesToUpgrade: rules.copiesToUpgrade,
      shopOdds: lookup.shopOdds(),
    },
  };
}

/**
 * The fallback for a set with no saved boards at all: a made-up board picked
 * by cost, range and shared traits (`pickTeam`), the dearest melee and
 * ranged units holding items, placed by our positioning rules
 * (lib/boards/positioning). `madeUp` is set,
 * so pictures label it "Example board". Null without the set's details.
 */
export function madeUpExampleBoard(lookup: SetLookup): ExampleBoard | null {
  const team = pickTeam(lookup, MADE_UP.level);
  if (team.length < 2) return null;
  const catalog = getCatalog(lookup);
  const front = team.filter((u) => (u.range ?? 1) < RANGED_FROM).sort((a, b) => b.cost - a.cost);
  const back = team.filter((u) => (u.range ?? 1) >= RANGED_FROM).sort((a, b) => b.cost - a.cost);
  const finished = catalog.recipes.filter((item) => item.imageUrl);
  const carryItems = finished.slice(0, rules.itemsPerUnit);
  const tankItems = finished.slice(rules.itemsPerUnit, rules.itemsPerUnit + 1);
  const lineup: Omit<ExamplePiece, "row" | "col">[] = [
    ...front.slice(0, MADE_UP.most).map((unit, i) => ({ unit: toUnitView(unit, lookup), stars: i === 0 ? 2 : 1, items: i === 0 ? tankItems : [] })),
    ...back.slice(0, MADE_UP.most).map((unit, i) => ({ unit: toUnitView(unit, lookup), stars: i === 0 ? 2 : 1, items: i === 0 ? carryItems : [] })),
  ];
  const named = lineup.find((p) => p.unit.ranged) ?? lineup[0];
  const layout = generateLayout(
    lineup.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { stars: p.stars })),
    { carryId: named.unit.id },
  );
  const pieces: ExamplePiece[] = layout.placements.map((spot) => ({ ...lineup[spot.index], row: spot.row, col: spot.col }));
  const carry = pieces.find((p) => p.unit.id === named.unit.id)!;
  const tank = pieces.find((p) => !p.unit.ranged && p !== carry) ?? null;
  const step = (id: ExampleStepId, list: ExamplePiece[]) => ({
    id,
    level: list.length,
    pieces: list,
    traits: traitRows(list.map((p) => p.unit), catalog.traits, catalog.units, 99),
  });
  // The opening: the carry (holding its first item) and three more, on the same spaces.
  const early = [carry, ...pieces.filter((p) => p !== carry)].slice(0, 4).map((p) => ({ ...p, stars: 1, items: p === carry ? p.items.slice(0, 1) : [] }));
  return {
    id: "made-up",
    name: "Example board",
    madeUp: true,
    carryId: carry.unit.id,
    tankId: tank?.unit.id ?? null,
    holderId: carry.unit.id,
    early: step("early", early),
    mid: step("mid", pieces),
    transition: step("transition", pieces),
    transitionStage: 1,
    final: step("final", pieces),
    midLevel: MADE_UP.level,
    midRound: "3-5",
    midParts: catalog.components.filter((item) => item.imageUrl).slice(0, 2),
    walk: null,
    odds: lookup.shopOdds(),
    problems: ["made up"],
  };
}

/** The game screen moment (see the top of this file), or null when the set has no board to show. */
export function toDemoScreen(lookup: SetLookup): DemoScreen | null {
  const board = pickExample(teachingBoards(lookup), GAME_SCREEN_NEED);
  if (!board) return null;
  const catalog = getCatalog(lookup);
  const kit = toSandboxKit(lookup);
  const level = board.midLevel;
  const pieces = board.mid.pieces;

  // The stage bar: every fight already played this stage was won, so the streak is those wins.
  const stage = board.midRound;
  const plain = stageRounds(stage);
  const played = plain.filter((r) => r.when === "past" && r.kind !== "carousel" && r.kind !== "encounter").map((r) => r.name);
  const rounds = withResults(plain, Object.fromEntries(played.map((name) => [name, "won" as const])));

  // Experience: the board reached this level in the round before, and every round gives the free experience.
  const xp = { have: rules.passiveXpPerRound, need: xpToNextLevel(level) };

  // Bench: a second copy of the cheapest 1-star units on the board (a third makes a 2-star), and the next unit the board adds.
  const onBoard = new Set(pieces.map((p) => p.unit.id));
  const pairs = pieces
    .filter((p) => p.stars === 1)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.unit.cost - b.p.unit.cost || a.i - b.i)
    .slice(0, SCENE.pairs)
    .map(({ p }) => p.unit);
  // The next unit the board's stage walk adds that is not on the board yet and that the shop offers at this level.
  const next = (board.walk?.arrivals ?? [])
    .map((a) => board.final.pieces.find((p) => p.unit.id === a.id)?.unit)
    .find((u): u is UnitView => !!u && !onBoard.has(u.id) && offeredAt(board.odds, level, u.cost));
  const bench = [...(next ? [next] : []), ...pairs];

  const pictures = tacticianPictures(companionsFile(), SCENE.health.length);
  return {
    from: { boardId: board.id, name: board.name, madeUp: board.madeUp },
    stage,
    rounds,
    seconds: SCENE.seconds,
    level,
    xp,
    odds: shopOddsFor(level, kit.rules),
    gold: SCENE.gold,
    winStreak: rounds.filter((r) => r.result === "won").length,
    board: pieces.map(({ unit, row, col, stars, items }) => ({ unit, row, col, stars, items })),
    bench,
    shop: rollShop(kit, level, seededRng(SCENE.shopSeed)).filter((u): u is UnitView => u !== null),
    traits: board.mid.traits.slice(0, SCREEN_TRAITS),
    itemBench: board.midParts,
    traitIcons: Object.fromEntries(catalog.traits.map((t) => [t.id, t.iconUrl])),
    players: SCENE.health.map((health, i) => ({
      name: i === SCENE.youAt ? "You" : `Player ${i < SCENE.youAt ? i + 2 : i + 1}`,
      health,
      you: i === SCENE.youAt,
      level: i === SCENE.youAt ? level : (SCENE.levels[i] ?? level),
      picture: pictures[i]?.imageUrl ?? null,
      next: i === SCENE.youAt + 1,
    })),
    costs: { xp: rules.xpCost, reroll: rules.rerollCost },
  };
}
