import rules from "@/data/rules.json";
import type { ScreenAreaId } from "@/components/guide/screen-areas";
import { damageFit } from "@/lib/game/item-fit";
import {
  activeTraitIds,
  allPieces,
  combine,
  xpToNextLevel,
  type SandboxKit,
  type SandboxSetup,
  type SandboxState,
} from "@/lib/game/sandbox";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import type { DemoScreen } from "@/lib/sets/demo-screen";

/**
 * The "Try it" step of each quick-start lesson: a starting moment for the
 * practice round (or the look-around picture) and the tasks the coach walks
 * through, one at a time. Units, traits and items are chosen from the set's
 * catalogue by data (cost, range, traits, recipes), never by name, so a new
 * set needs no change here. Words: plain, calm, kind; a game word is
 * explained where it first appears. Tasks never block: Next always works.
 */

export type PracticeTask = {
  /** One short instruction in plain imperative words. */
  instruction: string;
  /** Optional line of background under the instruction. */
  why?: string;
  /** "Show me how". */
  hint: string;
  /** Kind confirmation shown once it is done. */
  praise: string;
  /**
   * Whether it is done. `state` is the practice round (null in look mode),
   * `picked` the last part of the screen the player picked (null until they
   * pick one), `start` the round's first state.
   */
  done: (state: SandboxState | null, picked: ScreenAreaId | null, start: SandboxState | null) => boolean;
  /** Checklists only: checked live, so it can be undone (other items stay ticked once done). */
  live?: boolean;
  /**
   * A "press this part of the picture" task: the part that counts. The coach
   * answers a press on any other part with "Not that one: that's the ...".
   */
  target?: ScreenAreaId;
};

export type PracticePlan = {
  mode: "look" | "play";
  /** The part outlined at the start. */
  highlight?: ScreenAreaId;
  setup?: SandboxSetup;
  seed?: number;
  /** All tasks at once, in any order (free play), instead of one at a time. */
  checklist?: boolean;
  tasks: PracticeTask[];
};

/**
 * `press` is the verb for pressing a part of the picture: "Click" with a
 * mouse, "Tap" on a touch screen (components/lesson/usePressVerb). It
 * defaults to "Click".
 */
export type PracticeContext = { kit: SandboxKit; screen: DemoScreen; press?: PressVerb };
export type PressVerb = "Click" | "Tap";

// ---------------------------------------------------------------------------
// Picking things by data

const byCost = (a: UnitView, b: UnitView) => a.cost - b.cost || a.name.localeCompare(b.name);
const pictured = (u: UnitView) => Boolean(u.portraitUrl || u.splashUrl);

function units(kit: SandboxKit, filter: (u: UnitView) => boolean = () => true): UnitView[] {
  return kit.units.filter((u) => pictured(u) && filter(u)).sort(byCost);
}

/** The first unit matching, skipping ones already used. */
function pickUnit(kit: SandboxKit, used: UnitView[], filter: (u: UnitView) => boolean = () => true): UnitView | undefined {
  return units(kit, filter).find((u) => !used.some((x) => x.id === u.id));
}

/** A cheap melee unit and a cheap ranged unit, different from each other. */
function frontAndBack(kit: SandboxKit, used: UnitView[] = []) {
  const melee = pickUnit(kit, used, (u) => !u.ranged && u.cost <= 3);
  const ranged = pickUnit(kit, melee ? [...used, melee] : used, (u) => u.ranged && u.cost <= 3);
  return melee && ranged ? { melee, ranged } : null;
}

/** Two different item parts that make a finished item, plus that item. */
function partsAndItem(kit: SandboxKit): { first: ItemView; second: ItemView; result: ItemView } | null {
  for (const first of kit.components) {
    for (const second of kit.components) {
      if (first.id === second.id) continue;
      const result = combine(kit, first, second);
      if (result) return { first, second, result };
    }
  }
  return null;
}

const holding = (state: SandboxState | null, unitId: string) => (state ? allPieces(state).find((p) => p.unit.id === unitId) : undefined);
const onBoardAt = (state: SandboxState | null, unitId: string) => state?.board.find((p) => p.unit.id === unitId);

// ---------------------------------------------------------------------------
// Plans, by lesson id

function howYouWin({ press = "Click" }: PracticeContext): PracticePlan {
  return {
    mode: "look",
    highlight: "shop",
    tasks: [
      {
        instruction: `${press} the player list on the picture: the part that shows every player's health.`,
        why: `Everyone starts with ${rules.startingHealth} health, and you lose some each time you lose a fight.`,
        hint: `Look down the right edge: one row per player, each with a number. ${press} it in the picture, or press Players in the row of buttons above.`,
        praise: `Right, that's the player list. Your row is the bright one. The last of the ${rules.players} players with health left wins.`,
        done: (_s, picked) => picked === "players",
        target: "players",
      },
    ],
  };
}

function gameFlow({ screen, press = "Click" }: PracticeContext): PracticePlan {
  return {
    mode: "look",
    highlight: "shop",
    tasks: [
      {
        instruction: `${press} the stage tracker on the picture: the part that shows which round you are in.`,
        hint: `Look at the top middle. "${screen.stage}" means stage ${screen.stage.split("-")[0]}, round ${screen.stage.split("-")[1]}. ${press} it in the picture, or press Stage in the row of buttons above.`,
        praise: "Right, that's the stage tracker. Each icon is one round of this stage, and the gold one is now. Crossed swords mean a fight against another player.",
        done: (_s, picked) => picked === "stage",
        target: "stage",
      },
    ],
  };
}

function gold({ kit, press = "Click" }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  if (!team) return null;
  const used = [team.melee, team.ranged];
  const spare = pickUnit(kit, used, (u) => u.cost === 3) ?? pickUnit(kit, used, (u) => u.cost >= 2);
  if (!spare) return null;
  used.push(spare);
  const shop = [1, 2, 1, 2, 1].map((cost) => {
    const unit = pickUnit(kit, used, (u) => u.cost === cost) ?? pickUnit(kit, used);
    if (unit) used.push(unit);
    return unit ?? null;
  });
  const target = rules.interestPerGold;
  return {
    mode: "play",
    highlight: "shop",
    seed: 3,
    setup: {
      gold: target - 1,
      level: 3,
      shop,
      bench: [{ unit: spare }],
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `${press} your gold on the picture.`,
        hint: `It's the number with a coin, in the middle just above the shop. ${press} it in the picture, or press Gold in the row of buttons above.`,
        praise: "Right, that's your gold. Everything you buy is paid from it.",
        done: (_s, picked) => picked === "gold",
        target: "gold",
      },
      {
        instruction: "Buy one unit from the shop.",
        why: "The shop is the row of cards at the bottom. The number on a card is its cost in gold.",
        hint: "Press any card in the shop. The unit goes to your bench, the row under the board.",
        praise: "Bought. Your gold went down by the unit's cost.",
        done: (s) => (s?.counts.bought ?? 0) >= 1,
      },
      {
        instruction: `End with ${target} gold or more.`,
        why: `Interest: at the end of a round you earn ${rules.interestPerStep} extra gold for every ${target} gold you hold, up to ${rules.maxInterest}.`,
        hint: "Selling a unit gives its gold back. Press a unit on your bench to pick it up, then press Sell.",
        praise: `${target} gold or more. In a real game that would earn you interest at the end of the round.`,
        done: (s) => (s?.gold ?? 0) >= target,
      },
    ],
  };
}

function shopAndUpgrades({ kit }: PracticeContext): PracticePlan | null {
  const copy = pickUnit(kit, [], (u) => u.cost === rules.minUnitCost);
  if (!copy) return null;
  const team = frontAndBack(kit, [copy]);
  if (!team) return null;
  const used = [copy, team.melee, team.ranged];
  const others = [1, 2, 2, 3].map((cost) => {
    const unit = pickUnit(kit, used, (u) => u.cost === cost) ?? pickUnit(kit, used);
    if (unit) used.push(unit);
    return unit ?? null;
  });
  const pairs = rules.copiesToUpgrade - 1;
  return {
    mode: "play",
    highlight: "shop",
    seed: 4,
    setup: {
      gold: 6,
      level: 3,
      shop: [others[0], copy, others[1], others[2], others[3]],
      bench: Array.from({ length: pairs }, () => ({ unit: copy })),
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `Buy the ${copy.name} in the shop.`,
        why: `You already have ${pairs} on your bench. ${rules.copiesToUpgrade} copies of the same unit join into one stronger 2-star unit.`,
        hint: `It's the shop card with the same picture as the units on your bench. Press it to buy it for ${copy.cost} gold.`,
        praise: `The copies joined into a 2-star ${copy.name}. Look for the two stars on its picture.`,
        done: (s) => (holding(s, copy.id)?.stars ?? 0) >= 2,
      },
      {
        instruction: `Move your 2-star ${copy.name} onto the board so it fights.`,
        why: "Units on the bench only wait; it's the units on the board that fight.",
        hint: "Press it on the bench to pick it up, then press an empty space on the board.",
        praise: "Now it fights for you, and your bench has room again.",
        done: (s) => (onBoardAt(s, copy.id)?.stars ?? 0) >= 2,
      },
    ],
  };
}

function traits({ kit }: PracticeContext): PracticePlan | null {
  const candidates = kit.traits
    .map((trait) => {
      const first = trait.breakpoints[0] ?? 0;
      const members = units(kit, (u) => u.cost <= 3 && u.traits.some((t) => t.id === trait.id));
      return { trait, first, members };
    })
    .filter((c) => c.first >= 2 && c.first <= 3 && c.members.length >= c.first)
    .sort((a, b) => a.first - b.first || b.members.length - a.members.length || a.trait.name.localeCompare(b.trait.name));
  const pick = candidates[0];
  if (!pick) return null;
  const { trait, first, members } = pick;
  const fielded = members.slice(0, first - 1);
  const joiner = members[first - 1];
  const spare = pickUnit(kit, members, (u) => !u.traits.some((t) => t.id === trait.id));
  const frontCols = [3, 2, 4];
  const backCols = [3, 1, 5];
  const isOn = (s: SandboxState | null) => (s ? activeTraitIds(s, kit).includes(trait.id) : false);
  return {
    mode: "play",
    highlight: "traits",
    seed: 5,
    setup: {
      gold: 4,
      level: first,
      bench: [{ unit: joiner }, ...(spare ? [{ unit: spare }] : [])],
      board: fielded.map((unit, i) => ({
        unit,
        row: unit.ranged ? 3 : 0,
        col: unit.ranged ? backCols[i] : frontCols[i],
      })),
    },
    tasks: [
      {
        instruction: `Move ${joiner.name} onto the board to switch on ${trait.name}.`,
        why: `A trait is a bonus that units share. ${trait.name} switches on with ${first} different units on the board, and you have ${first - 1}.`,
        hint: `Press ${joiner.name} on the bench, then press an empty space on the board. Watch the trait list on the left.`,
        praise: `${trait.name} is on: its box in the trait list lit up. Point at it to read what it gives.`,
        done: isOn,
      },
      {
        instruction: `Now move ${joiner.name} back to the bench and watch ${trait.name} switch off.`,
        hint: `Press ${joiner.name} on the board, then press an empty bench slot.`,
        praise: "Only units on the board count towards traits. The bench never does.",
        done: (s) => !isOn(s),
      },
    ],
  };
}

function items({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  const parts = partsAndItem(kit);
  if (!team || !parts) return null;
  const extra = kit.components.find((c) => c.id !== parts.first.id && c.id !== parts.second.id);
  const carry = team.ranged;
  return {
    mode: "play",
    highlight: "items",
    seed: 6,
    setup: {
      gold: 4,
      level: 3,
      items: [parts.first, parts.second, ...(extra ? [extra] : [])],
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: carry, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `Put an item part on ${carry.name}, your ranged carry.`,
        why: "Your carry is the unit you want to deal most of the damage. Ranged units attack from the back row, so they live longer.",
        hint: `Press an item in the storage on the left, under the traits. Then press ${carry.name} in the back row.`,
        praise: "One part on. A part gives a small bonus by itself.",
        done: (s) => (onBoardAt(s, carry.id)?.items.length ?? 0) >= 1,
      },
      {
        instruction: `Give ${carry.name} a second part to make a finished item.`,
        why: `Two parts join into one finished item. For example, ${parts.first.name} and ${parts.second.name} make ${parts.result.name}.`,
        hint: `Press another part in the storage, then press ${carry.name} again.`,
        praise: "Two parts became one finished item. Point at it to read what it does.",
        done: (s) => (onBoardAt(s, carry.id)?.items ?? []).some((i) => !i.isComponent),
      },
    ],
  };
}

function levelOrReroll({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  if (!team) return null;
  const used = [team.melee, team.ranged];
  const third = pickUnit(kit, used, (u) => u.cost <= 2);
  if (!third) return null;
  used.push(third);
  const waiting = pickUnit(kit, used, (u) => u.cost <= 3);
  if (!waiting) return null;
  const level = 3;
  const presses = Math.ceil(xpToNextLevel(level) / kit.rules.xpPerBuy);
  return {
    mode: "play",
    highlight: "level",
    seed: 7,
    setup: {
      gold: rules.xpCost * presses + rules.rerollCost,
      level,
      bench: [{ unit: waiting }],
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: third, row: 0, col: 2 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `Buy experience until you reach level ${level + 1}.`,
        why: "Your level is how many units can fight at once. Experience (XP) raises it; buying XP costs gold.",
        hint: `Press Buy XP at the bottom left. Each press gives ${rules.xpPerBuy} XP for ${rules.xpCost} gold. The blue bar shows how close you are.`,
        praise: `Level ${level + 1}. One more unit can fight now.`,
        done: (s) => (s?.level ?? 0) >= level + 1,
      },
      {
        instruction: `Move ${waiting.name} from your bench onto the board.`,
        hint: `Press ${waiting.name} on the bench, then press an empty space on the board.`,
        praise: `${level + 1} units fighting instead of ${level}. That is what levelling buys you.`,
        done: (s) => (s?.board.length ?? 0) >= level + 1,
      },
    ],
  };
}

function shopOdds({ kit, press = "Click" }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  if (!team) return null;
  const level = 4;
  const presses = Math.ceil(xpToNextLevel(level) / kit.rules.xpPerBuy);
  return {
    mode: "play",
    highlight: "odds",
    seed: 5,
    setup: {
      // Room for one extra Buy XP press and two refreshes.
      gold: rules.xpCost * (presses + 1) + rules.rerollCost * 2,
      level,
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `${press} the shop odds on the picture.`,
        why: "They tell you how often each unit cost shows up in your shop at your level.",
        hint: `Look at the top of the shop panel, beside your level: five coloured shapes, each with a percentage. ${press} it in the picture, or press Shop odds in the row of buttons above.`,
        praise: "Right, that's the shop odds strip. One entry per cost, from 1 gold (grey) to 5 gold (gold).",
        done: (_s, picked) => picked === "odds",
        target: "odds",
      },
      {
        instruction: `Buy experience until you reach level ${level + 1}, and watch the odds change.`,
        hint: `Press Buy XP at the bottom left. Each press gives ${rules.xpPerBuy} XP for ${rules.xpCost} gold.`,
        praise: "New level, new odds: cheap units show up a little less, costly ones a little more.",
        done: (s) => (s?.level ?? 0) >= level + 1,
      },
      {
        instruction: "Refresh the shop once at the new level.",
        hint: "Press Reroll, under Buy XP.",
        praise: `Each refresh draws ${rules.shopSize} units using the odds for your level.`,
        done: (s, _p, start) => (s?.counts.rerolls ?? 0) > (start?.counts.rerolls ?? 0) && (s?.level ?? 0) >= level + 1,
      },
    ],
  };
}

function positioning({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  if (!team) return null;
  const { melee, ranged } = team;
  return {
    mode: "play",
    highlight: "board",
    seed: 8,
    setup: {
      gold: 0,
      level: 2,
      board: [
        { unit: melee, row: 3, col: 2 },
        { unit: ranged, row: 0, col: 4 },
      ],
    },
    tasks: [
      {
        instruction: `Move ${melee.name} to the front row.`,
        why: `${melee.name} is melee: it fights up close, so it should meet the enemy first. The front row is the top row, nearest the enemy side.`,
        hint: `Press ${melee.name} in the bottom row, then press any space in the top row.`,
        praise: "Tough melee units in front take the first hits.",
        done: (s) => onBoardAt(s, melee.id)?.row === 0,
      },
      {
        instruction: `Move ${ranged.name} to the back row.`,
        why: `${ranged.name} is ranged: it attacks from a distance, so it is safer at the back.`,
        hint: `Press ${ranged.name}, then press any space in the bottom row.`,
        praise: "Your ranged unit is now safe behind the front line.",
        done: (s) => onBoardAt(s, ranged.id)?.row === 3,
      },
    ],
  };
}

function firstGamePlan({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  const parts = partsAndItem(kit);
  if (!team || !parts) return null;
  const spare = pickUnit(kit, [team.melee, team.ranged], (u) => u.cost <= 2);
  const target = rules.interestPerGold;
  const gotBoth = (s: SandboxState | null) => (s?.counts.bought ?? 0) >= 1 && (s?.counts.itemsMade ?? 0) >= 1;
  return {
    mode: "play",
    highlight: "shop",
    seed: 9,
    checklist: true,
    setup: {
      gold: 20,
      level: 4,
      items: [parts.first, parts.second],
      bench: spare ? [{ unit: spare }] : [],
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: "Buy a unit.",
        hint: "Press a card in the shop. Reroll if you want different units.",
        praise: "Bought. It's waiting on your bench until you put it on the board.",
        done: (s) => (s?.counts.bought ?? 0) >= 1,
      },
      {
        instruction: "Put a unit you bought onto the board.",
        hint: "Press it on the bench, then press an empty space on the board.",
        praise: "It's on the board now, so it fights for you.",
        done: (s, _p, start) => Boolean(s && start && s.board.some((p) => p.uid >= start.nextUid)),
      },
      {
        instruction: "Make a finished item from two parts.",
        hint: "Press a part in the storage, then a unit. Do it again with the second part on the same unit.",
        praise: "Item made. It helps that unit in every fight from now on.",
        done: (s) => (s?.counts.itemsMade ?? 0) >= 1,
      },
      {
        instruction: `Finish with ${target} gold or more.`,
        hint: "Stop spending once you are close, or sell a unit you do not need.",
        praise: "In a real game, that saved gold would earn interest at the end of the round.",
        done: (s) => gotBoth(s) && (s?.gold ?? 0) >= target,
        live: true,
      },
    ],
  };
}

/**
 * Next steps, "Who gets the item": one defensive part and one offensive part
 * (told apart by the stats the fetch script saved), a melee unit in front and
 * a ranged unit behind. Give each part to the unit that uses it.
 */
function whoGetsTheItem({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  const guard = kit.components.find((c) => c.statKind === "defensive" && c.statWords?.length);
  if (!team || !guard) return null;
  const { melee, ranged } = team;
  // An offensive part that suits the back unit's damage type (lesson "Know each unit's role").
  const offensive = kit.components.filter((c) => c.statKind === "offensive" && c.statWords?.length);
  const hit = offensive.find((c) => damageFit(c, ranged) !== "mismatch") ?? offensive[0];
  if (!hit) return null;
  const holds = (s: SandboxState | null, unitId: string, itemId: string) =>
    (onBoardAt(s, unitId)?.items ?? []).some((i) => i.id === itemId || (i.recipe ?? []).some((p) => p.id === itemId));
  return {
    mode: "play",
    highlight: "items",
    seed: 10,
    setup: {
      gold: 0,
      level: 2,
      items: [guard, hit],
      board: [
        { unit: melee, row: 0, col: 3 },
        { unit: ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `Give ${guard.name} to the unit that takes the hits.`,
        why: `${guard.name} gives ${guard.statWords!.join(" and ")}, which helps a unit stay standing.`,
        hint: `Press ${guard.name} in the item storage, then press ${melee.name} in the front row.`,
        praise: `${melee.name} stands in front, so it uses that the most.`,
        done: (s) => holds(s, melee.id, guard.id),
      },
      {
        instruction: `Give ${hit.name} to your damage dealer.`,
        why: `${hit.name} gives ${hit.statWords!.join(" and ")}, which adds damage.`,
        hint: `Press ${hit.name} in the item storage, then press ${ranged.name} in the back row.`,
        praise: `${ranged.name} deals the damage from the back, so it uses that the most.`,
        done: (s) => holds(s, ranged.id, hit.id),
      },
    ],
  };
}

/**
 * Next steps, "Be strong now, not just later": two parts that make an item
 * wait in storage. Slam them: give both to one unit on the board, so the
 * finished item helps in every fight from now on.
 */
function tempoAndSlamming({ kit }: PracticeContext): PracticePlan | null {
  const team = frontAndBack(kit);
  const parts = partsAndItem(kit);
  if (!team || !parts) return null;
  const finishedOnBoard = (s: SandboxState | null) => (s?.board ?? []).some((p) => p.items.some((i) => !i.isComponent));
  return {
    mode: "play",
    highlight: "items",
    seed: 11,
    setup: {
      gold: 0,
      level: 2,
      items: [parts.first, parts.second],
      board: [
        { unit: team.melee, row: 0, col: 3 },
        { unit: team.ranged, row: 3, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: "Slam an item: give both parts to one unit on the board.",
        why: `Parts in storage help in no fights. ${parts.first.name} and ${parts.second.name} make ${parts.result.name} right now.`,
        hint: `Press ${parts.first.name} in the item storage, then a unit. Then press ${parts.second.name} and the same unit.`,
        praise: `${parts.result.name} is made. It helps in every fight from now on.`,
        done: finishedOnBoard,
      },
    ],
  };
}

export const PRACTICE: Record<string, (ctx: PracticeContext) => PracticePlan | null> = {
  "who-gets-the-item": whoGetsTheItem,
  "tempo-and-slamming": tempoAndSlamming,
  "how-you-win": howYouWin,
  "game-flow": gameFlow,
  gold,
  "shop-and-upgrades": shopAndUpgrades,
  traits,
  items,
  "level-or-reroll": levelOrReroll,
  positioning,
  "first-game-plan": firstGamePlan,
  "shop-odds": shopOdds,
};

/** The practice plan for a lesson, or null when the lesson has none or the set lacks what it needs. */
export function practicePlan(lessonId: string, ctx: PracticeContext): PracticePlan | null {
  return PRACTICE[lessonId]?.(ctx) ?? null;
}

/** The cheat sheet's free practice round: the same moment as the look-around picture. */
export function freePlaySetup(screen: DemoScreen): SandboxSetup {
  return {
    gold: screen.gold,
    level: screen.level,
    shop: screen.shop,
    bench: screen.bench.map((unit) => ({ unit })),
    board: screen.board.map((b) => ({ unit: b.unit, row: b.row, col: b.col, stars: b.stars, items: b.items })),
    items: screen.itemBench,
  };
}
