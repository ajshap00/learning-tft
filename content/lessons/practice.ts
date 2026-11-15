import rules from "@/data/rules.json";
import type { ScreenAreaId } from "@/components/guide/screen-areas";
import { damageFit } from "@/lib/game/item-fit";
import {
  activeTraitIds,
  allPieces,
  BOARD_COLS,
  shopOddsFor,
  xpToNextLevel,
  type SandboxKit,
  type SandboxSetup,
  type SandboxState,
} from "@/lib/game/sandbox";
import type { ExampleBoard, ExamplePiece } from "@/lib/boards/example-steps";
import { finalPiece, practiceUnits } from "@/lib/lessons/example-boards";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import type { DemoScreen } from "@/lib/sets/demo-screen";

/**
 * The "Try it" step of each quick-start lesson: a starting moment for the
 * practice round (or the look-around picture) and the tasks the coach walks
 * through, one at a time. The units on the board and bench, and the item
 * parts, come from one recommended board's early board (lib/boards/examples,
 * the "practice" need in lib/lessons/example-needs): its item holder, a melee
 * unit and the others, each on its early space, and parts of the items the
 * guide gives the holder or the board's tank and carry. The traits task uses
 * early units too, on their early spaces (at levels 2 and 3 the board's
 * stage walk has no other units). Shops the plans fill are any units of a
 * cost, as a shop is. The positioning task starts from a
 * deliberate mistake (melee behind, ranged in front) for the player to fix.
 * Nothing is named in code, so a new set needs no change here. Words: plain,
 * calm, kind; a game word is explained where it first appears. Tasks never
 * block: Next always works.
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
   * Optional: while the task waits, one line saying why the moment does not
   * count yet (the coach shows it as "Not quite: …"), or null when there is
   * nothing to correct. Same arguments as `done`.
   */
  notQuite?: (state: SandboxState | null, picked: ScreenAreaId | null, start: SandboxState | null) => string | null;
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
export type PracticeContext = { kit: SandboxKit; screen: DemoScreen; example?: ExampleBoard | null; press?: PressVerb };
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

/** The board's early units for the plans (lib/lessons/example-boards `practiceUnits`), or null. */
function team(ctx: PracticeContext) {
  return ctx.example ? practiceUnits(ctx.example, ctx.kit.components, rules.minUnitCost) : null;
}

/** A unit on its early (or saved) space, for a setup's board. */
const at = (p: ExamplePiece) => ({ unit: p.unit, row: p.row, col: p.col });

/** Units bought in this round (not in the starting moment), bench first. */
const boughtPieces = (state: SandboxState | null, start: SandboxState | null) =>
  state && start ? allPieces(state).filter((p) => p.uid >= start.nextUid) : [];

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
        hint: `Look down the right edge: one row per player, each with a number. ${press} it in the picture, or press Players in the row of part buttons.`,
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
        hint: `Look at the top middle. "${screen.stage}" means stage ${screen.stage.split("-")[0]}, round ${screen.stage.split("-")[1]}. ${press} it in the picture, or press Stage in the row of part buttons.`,
        praise: "Right, that's the stage tracker. Each icon is one round of this stage, and the gold one is now. Crossed swords mean a fight against another player.",
        done: (_s, picked) => picked === "stage",
        target: "stage",
      },
    ],
  };
}

function gold(ctx: PracticeContext): PracticePlan | null {
  const { kit, press = "Click" } = ctx;
  const t = team(ctx);
  if (!t) return null;
  const used = [t.melee.unit, t.ranged.unit, ...t.others.map((p) => p.unit)];
  const shop = [1, 2, 1, 2, 1].map((cost) => {
    const unit = pickUnit(kit, used, (u) => u.cost === cost) ?? pickUnit(kit, used);
    if (unit) used.push(unit);
    return unit ?? null;
  });
  // One gold above the interest line: the cheapest card keeps you on it, a pricier one drops you below. The choice is the lesson.
  const target = rules.interestPerGold;
  const spare = Math.min(...shop.flatMap((u) => (u ? [u.cost] : [])));
  if (!Number.isFinite(spare)) return null;
  const start = target + spare;
  return {
    mode: "play",
    highlight: "shop",
    seed: 3,
    setup: {
      gold: start,
      level: 3,
      shop,
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: `${press} your gold on the picture.`,
        hint: `It's the number with a coin, in the middle just above the shop. ${press} it in the picture, or press Gold in the row of part buttons.`,
        praise: "Right, that's your gold. Everything you buy is paid from it.",
        done: (_s, picked) => picked === "gold",
        target: "gold",
      },
      {
        instruction: `Buy a unit and still end on ${target} gold or more.`,
        why: `Interest: at the end of a round you earn ${rules.interestPerStep} extra gold for every ${target} gold you hold, up to ${rules.maxInterest} a round. The number on a shop card is its cost in gold.`,
        hint: `You have ${start} gold, so you can spend ${spare} and stay on ${target}. Look for a ${spare}-cost unit and press its card.`,
        praise: `Still on ${target} gold. In a real game that earns interest at the end of the round. Spend what's above each ${target}, and keep the rest.`,
        done: (s, _p, first) => boughtPieces(s, first).length >= 1 && (s?.gold ?? 0) >= target,
        notQuite: (s, _p, first) => {
          if (!s || s.gold >= target) return null;
          // Gold spent on rerolls or experience does not come back.
          if (s.counts.rerolls + s.counts.xpBought > 0) return `you're on ${s.gold} gold, under ${target}, and gold spent on a reroll or experience doesn't come back. Press Start over and buy a unit only.`;
          if (s.counts.bought < 1) return null;
          const last = boughtPieces(s, first).at(-1);
          const undo = last
            ? `Sell ${last.unit.name} back to get its gold (press it on your bench, then press Sell), then pick a cheaper card.`
            : "Sell the unit you bought to get its gold back, then pick a cheaper card.";
          return `you're on ${s.gold} gold, under ${target}, so this round earns less interest. ${undo}`;
        },
      },
    ],
  };
}

function shopAndUpgrades(ctx: PracticeContext): PracticePlan | null {
  const { kit } = ctx;
  const t = team(ctx);
  if (!t) return null;
  const copy = t.copy.unit;
  const used = [t.melee.unit, t.ranged.unit, ...t.others.map((p) => p.unit)];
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
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: `Buy the ${copy.name} in the shop.`,
        why: `You already have ${pairs} copies on your bench. ${rules.copiesToUpgrade} copies of the same unit combine into one stronger 2-star unit.`,
        hint: `It's the shop card with the same picture as the units on your bench. Press it to buy it for ${copy.cost} gold.`,
        praise: `The copies combined into a 2-star ${copy.name}. Look for the two stars on its picture.`,
        done: (s) => (holding(s, copy.id)?.stars ?? 0) >= 2,
      },
      {
        instruction: `Move your 2-star ${copy.name} onto the board so it fights.`,
        why: "Units on the bench don't fight; only the units on the board do.",
        hint: "Press it on the bench to pick it up, then press an empty space on the board.",
        praise: "Now it fights for you, and your bench has room again.",
        done: (s) => (onBoardAt(s, copy.id)?.stars ?? 0) >= 2,
      },
    ],
  };
}

function traits({ kit, example }: PracticeContext): PracticePlan | null {
  // A trait the early board switches on at 2 or 3, with its units on their early spaces: at level 2 or 3
  // the board's stage walk has only its early units (the final board's units come later).
  const board = example?.early.pieces ?? [];
  const candidates = kit.traits
    .map((trait) => {
      const first = trait.breakpoints[0] ?? 0;
      const members = board.filter((p) => p.unit.traits.some((t) => t.id === trait.id));
      return { trait, first, members };
    })
    .filter((c) => c.first >= 2 && c.first <= 3 && c.members.length >= c.first)
    .sort((a, b) => a.first - b.first || b.members.length - a.members.length || a.trait.name.localeCompare(b.trait.name));
  const pick = candidates[0];
  if (!pick) return null;
  const { trait, first, members } = pick;
  const fielded = members.slice(0, first - 1);
  const joiner = members[first - 1].unit;
  const spare = board.find((p) => !p.unit.traits.some((t) => t.id === trait.id))?.unit;
  const isOn = (s: SandboxState | null) => (s ? activeTraitIds(s, kit).includes(trait.id) : false);
  return {
    mode: "play",
    highlight: "traits",
    seed: 5,
    setup: {
      gold: 4,
      level: first,
      bench: [{ unit: joiner }, ...(spare ? [{ unit: spare }] : [])],
      board: fielded.map(at),
    },
    tasks: [
      {
        instruction: `Move ${joiner.name} onto the board to switch on ${trait.name}.`,
        why: `A trait is a group label units share, and enough different units with it on the board switch on a bonus. ${trait.name} switches on with ${first}, and you have ${first - 1}.`,
        hint: `Press ${joiner.name} on the bench, then press an empty space on the board. Watch the trait list on the left.`,
        praise: `${trait.name} is on: its box in the trait list lit up. Point at it to read what it gives.`,
        done: isOn,
      },
      {
        instruction: `Now move ${joiner.name} back to the bench and watch ${trait.name} switch off.`,
        hint: `Press ${joiner.name} on the board, then press an empty bench slot.`,
        praise: "Only units on the board count toward traits. The bench never does.",
        done: (s) => !isOn(s),
      },
    ],
  };
}

function items(ctx: PracticeContext): PracticePlan | null {
  const { kit } = ctx;
  const t = team(ctx);
  const parts = t ? { first: t.parts[0], second: t.parts[1], result: t.item } : null;
  if (!t || !parts) return null;
  // A third part: one of the board carry's saved items, so the storage holds only parts this board uses.
  const carryItems = ctx.example ? (finalPiece(ctx.example, ctx.example.carryId)?.items ?? []) : [];
  const extraId = carryItems.flatMap((i) => i.recipe ?? []).find((r) => r.id !== parts.first.id && r.id !== parts.second.id)?.id;
  const extra = kit.components.find((c) => c.id === extraId);
  const carry = t.ranged.unit;
  return {
    mode: "play",
    highlight: "items",
    seed: 6,
    setup: {
      gold: 4,
      level: 3,
      items: [parts.first, parts.second, ...(extra ? [extra] : [])],
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: `Put an item part on ${carry.name}, your carry at the back.`,
        why: "Your carry is the unit you want to deal most of the damage, so it gets your items first.",
        hint: `Press an item part in the storage on the left, under the traits. Then press ${carry.name} at the back of your board.`,
        praise: "One part on. A part gives a small bonus by itself.",
        done: (s) => (onBoardAt(s, carry.id)?.items.length ?? 0) >= 1,
      },
      {
        instruction: `Give ${carry.name} a second part to make a finished item.`,
        why: `Two parts combine into one finished item. For example, ${parts.first.name} and ${parts.second.name} make ${parts.result.name}.`,
        hint: `Press another part in the storage, then press ${carry.name} again.`,
        praise: "Two parts became one finished item. Point at it to read what it does.",
        done: (s) => (onBoardAt(s, carry.id)?.items ?? []).some((i) => !i.isComponent),
      },
    ],
  };
}

/**
 * Lesson 7, "Level up or reroll?": a full board, and a second copy of two of
 * its units waiting on the bench, so two pairs and rolling is the right buy
 * (the lesson's cards: pairs mean roll; a unit that would switch on a trait
 * means level). A second copy adds no trait (a trait counts each different
 * unit once), so leveling to field one adds little. The pairs are the
 * cheapest units fighting that the shop can show at this level, so a reroll
 * can find the third copy. The coach answers either move.
 */
function levelOrReroll(ctx: PracticeContext): PracticePlan | null {
  const { kit } = ctx;
  const t = team(ctx);
  if (!t) return null;
  const field = [t.melee, t.others[0], t.ranged];
  const level = 3;
  const odds = shopOddsFor(level, kit.rules);
  const pairs = field
    .map((p) => p.unit)
    .filter((u) => (odds[u.cost - 1] ?? 0) > 0)
    .sort(byCost)
    .slice(0, 2);
  if (pairs.length < 2) return null;
  // A fixed first shop without the pairs' third copies, so the choice is level or roll, not a cheap buy.
  const used = [t.melee.unit, t.ranged.unit, ...t.others.map((p) => p.unit)];
  const shop = [1, 1, 2, 1, 2].map((cost) => {
    const unit = pickUnit(kit, used, (u) => u.cost === cost) ?? pickUnit(kit, used);
    if (unit) used.push(unit);
    return unit ?? null;
  });
  const gold = rules.xpCost + rules.rerollCost * 2;
  const owned = rules.copiesToUpgrade - 1;
  const both = `${pairs[0].name} and ${pairs[1].name}`;
  const rolled = (s: SandboxState | null) => (s?.counts.rerolls ?? 0) >= 1;
  return {
    mode: "play",
    highlight: "level",
    seed: 7,
    setup: {
      gold,
      level,
      shop,
      // One copy of each fights; the rest of each pair waits on the bench.
      bench: pairs.flatMap((unit) => Array.from({ length: owned - 1 }, () => ({ unit }))),
      board: field.map(at),
    },
    tasks: [
      {
        instruction: "Level up or reroll? Make your move.",
        why: `Your board is full at level ${level}. You own ${owned} copies each of ${both}: one of each fights, and the other waits on your bench. You have ${gold} gold.`,
        hint: `Use the lesson's test. Pairs mean roll: each reroll is a chance at the third copy that makes a 2-star. A unit on your bench that would switch on a trait means level. Then press Reroll or Buy XP.`,
        praise: `Rolling was the right buy: with pairs of ${both}, each reroll is a chance at the third copy that makes a 2-star. Leveling wins instead when the new slot gets a unit worth adding, like one that switches on a trait.`,
        done: rolled,
        notQuite: (s) => {
          if (!s || rolled(s) || s.counts.xpBought < 1) return null;
          const next = s.gold >= rules.rerollCost ? "You still have gold to reroll." : "Press Start over and try the other move.";
          return `leveling pays off when the new slot gets a unit worth adding, like one that switches on a trait. Second copies of ${both} add no trait, so rolling for the third copy is the better buy. ${next}`;
        },
      },
    ],
  };
}

function shopOdds(ctx: PracticeContext): PracticePlan | null {
  const { kit, press = "Click" } = ctx;
  const t = team(ctx);
  if (!t) return null;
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
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: `${press} the shop odds on the picture.`,
        why: "They tell you how often each unit cost shows up in your shop at your level.",
        hint: `Look in the shop panel, next to your level: five colored shapes, each with a percentage. ${press} it in the picture, or press Shop odds in the row of part buttons.`,
        praise: "Right, that's the shop odds strip. One entry per cost, from 1-cost units (gray) to 5-cost units (gold).",
        done: (_s, picked) => picked === "odds",
        target: "odds",
      },
      {
        instruction: `Buy experience until you reach level ${level + 1}, and watch the odds change.`,
        hint: `Press Buy XP at the bottom left. Each press gives ${rules.xpPerBuy} experience for ${rules.xpCost} gold.`,
        praise: "New level, new odds: cheap units show up a little less, pricier ones a little more.",
        done: (s) => (s?.level ?? 0) >= level + 1,
      },
      {
        instruction: "Reroll the shop once at the new level.",
        hint: "Press Reroll, under Buy XP.",
        praise: `Each reroll draws ${rules.shopSize} units using the odds for your level.`,
        done: (s, _p, start) => (s?.counts.rerolls ?? 0) > (start?.counts.rerolls ?? 0) && (s?.level ?? 0) >= level + 1,
      },
    ],
  };
}

/** The board's front rows (nearest the enemy, the top of the picture) and back rows, as lesson 8's cards teach. */
export const FRONT_ROWS = [0, 1];
export const BACK_ROWS = [2, 3];

/**
 * Whether the unit `carryId` stands guarded: in a back row, with a melee unit
 * (a tank) in front of it or beside it on the same side of the board, that is
 * in a row no further back, and in the next column or the same half.
 */
export function guarded(state: SandboxState | null, carryId: string): boolean {
  const carry = onBoardAt(state, carryId);
  if (!state || !carry || !BACK_ROWS.includes(carry.row)) return false;
  const middle = Math.floor(BOARD_COLS / 2);
  const half = (col: number) => Math.sign(col - middle);
  return state.board.some(
    (p) =>
      p.uid !== carry.uid &&
      !p.unit.ranged &&
      p.row <= carry.row &&
      (Math.abs(p.col - carry.col) <= 1 || (half(p.col) !== 0 && half(p.col) === half(carry.col))),
  );
}

function positioning(ctx: PracticeContext): PracticePlan | null {
  const t = team(ctx);
  if (!t) return null;
  // The mistake to fix: the board's melee unit in the back row and its ranged unit in front.
  const melee = t.melee.unit;
  const ranged = t.ranged.unit;
  const moved = (s: SandboxState | null, start: SandboxState | null, unitId: string) => {
    const now = onBoardAt(s, unitId);
    const then = onBoardAt(start, unitId);
    return Boolean(now && then && (now.row !== then.row || now.col !== then.col));
  };
  return {
    mode: "play",
    highlight: "board",
    seed: 8,
    setup: {
      gold: 0,
      level: 2,
      board: [
        { unit: melee, row: 3, col: 2 },
        { unit: ranged, row: 0, col: 3 },
      ],
    },
    tasks: [
      {
        instruction: `Move ${melee.name} to the front.`,
        why: `${melee.name} is melee: it fights up close, so it should meet the enemy first. The front rows are the top two rows, nearest the enemy side.`,
        hint: `Press ${melee.name} in the bottom row, then press any space in the top two rows.`,
        praise: "Tough melee units in front take the first hits.",
        done: (s) => FRONT_ROWS.includes(onBoardAt(s, melee.id)?.row ?? -1),
        notQuite: (s, _p, start) =>
          moved(s, start, melee.id) && !FRONT_ROWS.includes(onBoardAt(s, melee.id)?.row ?? -1)
            ? "that's still one of the back rows. The front rows are the top two, nearest the enemy."
            : null,
      },
      {
        instruction: `Move ${ranged.name} to the back, guarded by ${melee.name}.`,
        why: `${ranged.name} is ranged: it attacks from a distance, so it is safer in the back rows. Keep ${melee.name} in front of it or right beside it, on the same side, so enemies reach ${melee.name} first.`,
        hint: `Press ${ranged.name}, then press a space in the bottom two rows, behind ${melee.name} or right beside it.`,
        praise: `${ranged.name} is safe in the back, with ${melee.name} guarding it to take the first hits.`,
        done: (s) => guarded(s, ranged.id),
        notQuite: (s, _p, start) => {
          const carry = onBoardAt(s, ranged.id);
          if (!carry || !moved(s, start, ranged.id)) return null;
          if (!BACK_ROWS.includes(carry.row)) return "that's still one of the front rows. The back rows are the bottom two.";
          return `${ranged.name} is in the back, but ${melee.name} isn't in front of it or beside it, so nothing guards it. Move it behind ${melee.name} or right beside it.`;
        },
      },
    ],
  };
}

function firstGamePlan(ctx: PracticeContext): PracticePlan | null {
  const t = team(ctx);
  if (!t) return null;
  const parts = { first: t.parts[0], second: t.parts[1] };
  const spare = t.others[0].unit;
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
      bench: [{ unit: spare }],
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: "Buy a unit.",
        hint: "Press a card in the shop. Reroll if you want different units.",
        praise: "Bought. It sits on your bench until you put it on the board.",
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
function whoGetsTheItem(ctx: PracticeContext): PracticePlan | null {
  const { kit, example } = ctx;
  const t = team(ctx);
  if (!t || !example) return null;
  const melee = t.melee.unit;
  const ranged = t.ranged.unit;
  // Parts of items this board really builds: a defensive part of its tank's items, and an
  // offensive part of the holder's items that suits the back unit's damage type (lesson "Know your unit roles").
  const partsOf = (list: ItemView[]) => list.flatMap((i) => i.recipe ?? []).flatMap((r) => kit.components.filter((c) => c.id === r.id));
  const tankItems = finalPiece(example, example.tankId)?.items ?? [];
  const guard = partsOf(tankItems).find((c) => c.statKind === "defensive" && c.statWords?.length);
  const hit = partsOf(t.ranged.items).find((c) => c.statKind === "offensive" && c.statWords?.length && damageFit(c, ranged) !== "mismatch");
  if (!guard || !hit) return null;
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
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: `Give ${guard.name} to the unit that takes the hits.`,
        why: `${guard.name} gives ${guard.statWords!.join(" and ")}, which helps a unit stay standing.`,
        hint: `Press ${guard.name} in the item storage, then press ${melee.name} in the front row.`,
        praise: `${melee.name} stands in front and takes the hits, so it gets the most from it.`,
        done: (s) => holds(s, melee.id, guard.id),
      },
      {
        instruction: `Give ${hit.name} to your damage dealer.`,
        why: `${hit.name} gives ${hit.statWords!.join(" and ")}, which adds damage.`,
        hint: `Press ${hit.name} in the item storage, then press ${ranged.name} in the back row.`,
        praise: `${ranged.name} deals the damage from the back, so it gets the most from it.`,
        done: (s) => holds(s, ranged.id, hit.id),
      },
    ],
  };
}

/**
 * Next steps, "Build items now or later?": two parts that make an item
 * wait in storage. Slam them: give both to one unit on the board, so the
 * finished item helps in every fight from now on.
 */
function tempoAndSlamming(ctx: PracticeContext): PracticePlan | null {
  const t = team(ctx);
  if (!t) return null;
  const parts = { first: t.parts[0], second: t.parts[1], result: t.item };
  const finishedOnBoard = (s: SandboxState | null) => (s?.board ?? []).some((p) => p.items.some((i) => !i.isComponent));
  return {
    mode: "play",
    highlight: "items",
    seed: 11,
    setup: {
      gold: 0,
      level: 2,
      items: [parts.first, parts.second],
      board: [at(t.melee), at(t.ranged)],
    },
    tasks: [
      {
        instruction: "Slam an item: give both parts to one unit on the board.",
        why: `Parts sitting in storage don't help in any fight. ${parts.first.name} and ${parts.second.name} make ${parts.result.name} right now.`,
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

/**
 * Whether the coach shows the picture's row of part buttons (and the picked
 * part's explanation) while `task` waits; `task` null means every task is done.
 * Tasks are done on the picture itself, so the row waits for free exploring
 * after the last one, except where a task needs it: a "press this part" task
 * in the practice round (there the parts hold real controls, so they are not
 * buttons, and keyboard and screen-reader players press the part's name in the
 * row), and a "press this part" task whose hint is open (every such hint
 * offers the row as the other way).
 */
export function showsPartRow(plan: PracticePlan, task: PracticeTask | null, hintOpen = false): boolean {
  if (!task) return true;
  if (!task.target) return false;
  return plan.mode === "play" || hintOpen;
}

/**
 * The part picked when the round opens: none when the plan asks the player to
 * press a part (a part already picked would compete with the task, or give the
 * answer away), else the part the tasks work in (`highlight`).
 */
export function startPart(plan: PracticePlan): ScreenAreaId | null {
  return plan.tasks.some((task) => task.target) ? null : (plan.highlight ?? null);
}

/** The practice plan for a lesson, or null when the lesson has none or the set lacks what it needs. */
export function practicePlan(lessonId: string, ctx: PracticeContext): PracticePlan | null {
  return PRACTICE[lessonId]?.(ctx) ?? null;
}

/** The cheat sheet's free practice round: the same moment as the look-around picture. */
export function freePlaySetup(screen: DemoScreen): SandboxSetup {
  return {
    gold: screen.gold,
    level: screen.level,
    xp: screen.xp.have,
    shop: screen.shop,
    bench: screen.bench.map((unit) => ({ unit })),
    board: screen.board.map((b) => ({ unit: b.unit, row: b.row, col: b.col, stars: b.stars, items: b.items })),
    items: screen.itemBench,
  };
}
