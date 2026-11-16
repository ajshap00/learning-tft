import rules from "@/data/rules.json";
import type { ScreenAreaId } from "@/components/guide/screen-areas";
import { damageFit } from "@/lib/game/item-fit";
import { fightRoundsBefore, healthRange, lossDamage, stageBaseDamage } from "@/lib/game/player-damage";
import { healthAt, nextRound, stageForLevel, type PracticeFrame } from "@/lib/game/practice-frame";
import type { RoundKind } from "@/lib/game/stage-rounds";
import {
  activeTraitIds,
  allPieces,
  BOARD_COLS,
  BOARD_ROWS,
  shopOddsFor,
  xpToNextLevel,
  type SandboxKit,
  type SandboxSetup,
  type SandboxState,
} from "@/lib/game/sandbox";
import { getLevelling, levelTimingPlaceholders } from "@/lib/levelling";
import type { ExampleBoard, ExamplePiece } from "@/lib/boards/example-steps";
import { finalPiece, practiceUnits } from "@/lib/lessons/example-boards";
import { countWord, listWords } from "@/lib/format";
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
  /** Optional: the confirmation for the round as it stands now, in place of `praise` (a tip added only when it applies). */
  praiseFor?: (state: SandboxState | null) => string;
  /**
   * Optional: while the task waits, why the moment does not count yet (the
   * coach shows it as "Not quite. …", so it starts with a capital), or null
   * when there is nothing to correct. Same arguments as `done`.
   */
  notQuite?: (state: SandboxState | null, picked: ScreenAreaId | null, start: SandboxState | null, press?: PicturePress | null) => string | null;
  /**
   * Whether it is done. `state` is the practice round (null in look mode),
   * `picked` the last part of the screen the player picked (null until they
   * pick one), `start` the round's first state, `press` the last press inside
   * the picture made while this task waited (null before one).
   */
  done: (state: SandboxState | null, picked: ScreenAreaId | null, start: SandboxState | null, press?: PicturePress | null) => boolean;
  /** Checklists only: checked live, so it can be undone (other items stay ticked once done). */
  live?: boolean;
  /**
   * A "press this part of the picture" task: the part that counts. The coach
   * answers a press on any other part with "Not that one: that's the ...".
   */
  target?: ScreenAreaId;
};

/**
 * A press inside the look-around picture, finer than a part: the row of the
 * player list (its player's name) or the round icon of the stage tracker
 * ("4-3") nearest the press (components/lesson/TryIt).
 */
export type PicturePress = { part: ScreenAreaId | null; player?: string; round?: string };

export type PracticePlan = {
  mode: "look" | "play";
  /** The part outlined at the start. */
  highlight?: ScreenAreaId;
  setup?: SandboxSetup;
  seed?: number;
  /** All tasks at once, in any order (free play), instead of one at a time. */
  checklist?: boolean;
  tasks: PracticeTask[];
  /**
   * The frame around the round (stage bar, your health, the player list): lib/game/practice-frame. Left out, it is
   * worked out from the setup's level, so every Try it shows a stage and players that fit its own moment.
   */
  frame?: PracticeFrame;
  /** A static "their strongest units are on this side" marker over one side of the board (components/game/GameScreen). */
  enemySide?: "left" | "right";
  /**
   * A choice the coach judges when the player presses End the round (the site's own button, in the coach): the
   * reply for the state then (`endRoundReply`). Its task waits until then.
   */
  judge?: (now: SandboxState, start: SandboxState) => Reply;
  /** Lesson 9's walk through one made-up game: the moments in order, each a plan of its own. The plan's own fields are the first moment's. */
  moments?: Moment[];
};

/** The coach's answer to End the round: what went well first, then "Not quite. ..." with the reason when the move was weaker. */
export type Reply = { well: string; notQuite: string | null };

/**
 * One moment of lesson 9's practice game: a heading, the lessons it calls back
 * to, and its plan. A second variant is either the same moment with a twist (a
 * button in the coach after the reply) or a second seeded version (`seeded`: a
 * replay starts on the other one).
 */
export type Moment = {
  id: string;
  title: string;
  /** "Lessons 3 and 7": the lessons the moment uses. */
  recalls: string;
  variants: PracticePlan[];
  /** Per variant, the button that opens the next one once this one is answered: "Same moment after a losing streak". */
  twist?: string[];
  /** The variants are versions of one moment: a replay starts on a different one. */
  seeded?: boolean;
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

function howYouWin({ screen, press = "Click" }: PracticeContext): PracticePlan {
  const s = stageOf(screen.stage);
  // The player nearest to being knocked out, and how many big losses (a full enemy team at your level left standing) would do it.
  const lowest = [...screen.players].sort((a, b) => a.health - b.health)[0];
  const big = lossDamage(s, screen.level);
  const losses = Math.ceil(lowest.health / big);
  const lossWords = `${countWord(losses)} big ${losses === 1 ? "loss" : "losses"}`;
  return {
    mode: "look",
    highlight: "shop",
    tasks: [
      {
        instruction: `${press} the player list on the picture: the part that shows every player's health.`,
        why: `Everyone started with ${rules.startingHealth} health. It's round ${screen.stage} now, and lost fights have taken some away.`,
        hint: `Find the player list: one picture per player, each with a number under it. ${press} it in the picture, or press Players in the row of part buttons.`,
        praise: `Right, that's the player list. Your row is the bright one. The last of the ${rules.players} players with health left wins.`,
        done: (_s, picked) => picked === "players",
        target: "players",
      },
      {
        instruction: `Who's in danger? ${press} the player with the least health.`,
        why: "The list is sorted by health, most first.",
        hint: `Find the smallest number in the list. It's the last player, at ${lowest.health} health. ${press} that player.`,
        praise: `Right, ${lowest.health} health is the least. At stage ${s}, a loss costs ${stageBaseDamage(s)} health, plus ${rules.playerDamagePerUnit} for each enemy unit left standing. So ${lossWords} would knock this player out.`,
        done: (_s, _p, _f, at) => at?.player === lowest.name,
        notQuite: (_s, _p, _f, at) => {
          if (at?.part && at.part !== "players") return `That's not the player list. ${press} a player in the list.`;
          const player = at?.player ? screen.players.find((p) => p.name === at.player) : undefined;
          if (!player || player.name === lowest.name) return null;
          return `${player.you ? "That's you, on" : "That player has"} ${player.health} health. Look for a smaller number.`;
        },
      },
    ],
  };
}

/** What a round brings, for lesson 2's next-round task: the game's icon and the round kind. */
const ROUND_KINDS: Record<RoundKind, string> = {
  fight: "Crossed swords mean a fight against another player.",
  augment: "It's an augment round: you pick a bonus that lasts for the rest of the game.",
  carousel: "It's the carousel: every player picks one of the choices circling the middle.",
  monster: "It's a monster round: you fight monsters that drop gold and components.",
  encounter: "It's the opening round. Most games open with an encounter here, a random event that sets up something special for that game.",
};

function gameFlow({ screen, press = "Click" }: PracticeContext): PracticePlan {
  const [s, r] = screen.stage.split("-");
  const next = screen.rounds.find((round) => round.when === "next");
  const tasks: PracticeTask[] = [
    {
      instruction: `${press} the stage tracker on the picture: the part that shows which round you are in.`,
      hint: `Look at the top middle. "${screen.stage}" means stage ${s}, round ${r}. ${press} it in the picture, or press Stage in the row of part buttons.`,
      praise: "Right, that's the stage tracker. Each icon is one round of this stage, and the gold one is now.",
      done: (_s, picked) => picked === "stage",
      target: "stage",
    },
  ];
  if (next) {
    tasks.push({
      instruction: `${press} the stage tracker's next icon. What kind of round is it?`,
      why: "The icons after the gold one are the rounds still to come.",
      hint: `It's the icon just after the gold one, round ${next.name}. ${press} it in the picture.`,
      praise: `Right, round ${next.name} comes next. ${ROUND_KINDS[next.kind]}`,
      done: (_s, _p, _f, at) => at?.round === next.name,
      notQuite: (_s, _p, _f, at) => {
        if (at?.part && at.part !== "stage") return `That's not the stage tracker. ${press} an icon in the stage tracker.`;
        const round = at?.round ? screen.rounds.find((x) => x.name === at.round) : undefined;
        if (!round || round.name === next.name) return null;
        const which = round.when === "now" ? "the gold one, the round you're in now" : round.when === "past" ? "a round already played" : "later in this stage";
        return `That's round ${round.name}, ${which}. The next round is the icon just after the gold one.`;
      },
    });
  }
  return { mode: "look", highlight: "shop", tasks };
}

/**
 * Lesson 3, "Make your gold grow": one gold above the interest line, and a
 * copy of a cheap unit already on the board in the shop. The copy keeps you on
 * the line and starts a pair; the other cards pair with nothing, and the
 * pricier ones drop you below the line. The choice is the lesson: spend only
 * what's above your last full step, on something your team uses.
 */
function gold(ctx: PracticeContext): PracticePlan | null {
  const { kit, press = "Click" } = ctx;
  const t = team(ctx);
  if (!t) return null;
  const copy = t.copy.unit;
  const used = [t.melee.unit, t.ranged.unit, ...t.others.map((p) => p.unit)];
  const [a, b, c, d] = [1, 2, 1, 2].map((cost) => {
    const unit = pickUnit(kit, used, (u) => u.cost === cost) ?? pickUnit(kit, used);
    if (unit) used.push(unit);
    return unit ?? null;
  });
  const target = rules.interestPerGold;
  const start = target + copy.cost;
  const undo = (unit: UnitView | undefined) =>
    unit ? `Sell ${unit.name} to get its gold back: press it on your bench, then press Sell.` : "Sell the unit you bought to get its gold back.";
  return {
    mode: "play",
    highlight: "shop",
    seed: 3,
    setup: {
      gold: start,
      // Level 4 puts the round in stage 2 (stageForLevel), where saving toward the interest steps starts; stage 1 buys freely.
      level: 4,
      shop: [a, b, copy, c, d],
      board: [at(t.melee), at(t.ranged), at(t.copy)],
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
        instruction: `Buy the ${copy.name} copy and still end on ${target} gold or more.`,
        why: `At the end of a round, you earn interest. Every ${target} gold you hold earns ${rules.interestPerStep} extra gold, up to ${rules.maxInterest} a round. You have one ${copy.name} on your board, so a second copy starts a pair. The number on a shop card is its cost in gold.`,
        hint: `You have ${start} gold, so you can spend ${copy.cost} and stay on ${target}. Find the card with the same picture as your ${copy.name} and press it.`,
        praise: `Still on ${target} gold, and your ${copy.name} has a pair now. In a real game that earns interest at the end of the round. If you spend, spend only what's above your last full ${target}, on something your team uses, and keep saving toward ${rules.maxInterestGold}, unless a level is due or your health is low.`,
        done: (s, _p, first) => boughtPieces(s, first).some((p) => p.unit.id === copy.id) && (s?.gold ?? 0) >= target,
        notQuite: (s, _p, first) => {
          if (!s) return null;
          // A card that pairs with nothing you own, bought instead of the copy.
          const stray = boughtPieces(s, first).find((p) => p.unit.id !== copy.id);
          if (s.gold >= target) return stray ? `${stray.unit.name} pairs with nothing you own, so it adds no upgrade. ${undo(stray.unit)} Then buy the ${copy.name}.` : null;
          // Gold spent on rerolls or experience does not come back.
          if (s.counts.rerolls + s.counts.xpBought > 0) return `You're on ${s.gold} gold, under ${target}. Gold spent on a reroll or experience doesn't come back. Press Start over and buy the ${copy.name} only.`;
          if (s.counts.bought < 1) return null;
          return `You're on ${s.gold} gold, under ${target}, so this round earns less interest. ${undo(boughtPieces(s, first).at(-1)?.unit)} Then buy the ${copy.name}.`;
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
        why: "Units on the bench don't fight. Only the units on the board do.",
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
        why: `A trait is a group label units share. Enough different units with it on the board switch on a bonus. ${trait.name} switches on with ${first}, and you have ${first - 1}.`,
        hint: `Press ${joiner.name} on the bench, then press an empty space on the board. Watch the trait list on the left.`,
        praise: `${trait.name} is on. Its box in the trait list lit up. Tap or point at it to read what it gives.`,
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
  // What each component in storage gives, from set data (lesson 6: match the item to the unit).
  const stored = [parts.first, parts.second, ...(extra ? [extra] : [])].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  const stats = stored.filter((c) => c.statWords?.length).map((c) => `${c.name} gives ${listWords(c.statWords!)}`);
  const statLine = stats.length > 0 ? ` Each component gives a small bonus: ${listWords(stats)}.` : "";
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
        instruction: `Put a component on ${carry.name}, your carry at the back.`,
        why: `Your carry is the unit you want to deal most of the damage, so it gets your items first.${statLine}`,
        hint: `Press a component in the storage on the left, under the traits. Then press ${carry.name} at the back of your board.`,
        praise: "One component on. A component gives a small bonus by itself.",
        done: (s) => (onBoardAt(s, carry.id)?.items.length ?? 0) >= 1,
      },
      {
        instruction: `Give ${carry.name} a second component to make a finished item.`,
        why: `Two components combine into one finished item. For example, ${parts.first.name} and ${parts.second.name} make ${parts.result.name}.`,
        hint: `Press another component in the storage, then press ${carry.name} again.`,
        praise: "Two components became one finished item. Tap or point at it to read what it does.",
        done: (s) => (onBoardAt(s, carry.id)?.items ?? []).some((i) => !i.isComponent),
      },
    ],
  };
}

/**
 * Lesson 7, "Level up or reroll?": the moment the lesson decides, the usual
 * round for level 7 on a board that levels up (the same setup as lesson 9's
 * level moment, `levelSevenSetup`): a full board, a second copy of two of its
 * units waiting on the bench, and gold above the top interest step. Leveling
 * on pace is the right buy (the lesson's cards: level on pace even without a
 * perfect unit to add; pairs alone don't mean roll on a board that levels).
 * One Buy XP reaches the next level, and a second copy from the bench can fill
 * the new slot. The coach answers either move.
 */
/** When rolling at your level beats a level on a board that levels up (docs/rules/spending.md rules 3, 4 and 7, "Early rolls need a purpose"). */
const ROLL_INSTEAD = "Rolling at your level wins instead on a board that stays there on purpose, a long win streak worth keeping, pairs for your final board, or low health.";

function levelOrReroll(ctx: PracticeContext): PracticePlan | null {
  const at7 = levelSevenSetup(ctx);
  if (!at7) return null;
  const { level, board, round, gold, xp, shop, pairs, both, bigRollStage } = at7;
  const owned = rules.copiesToUpgrade - 1;
  const leveled = (s: SandboxState | null, start: SandboxState | null) => !!s && !!start && s.level > start.level;
  const filled = (s: SandboxState | null, start: SandboxState | null) => leveled(s, start) && s!.board.length > start!.board.length;
  return {
    mode: "play",
    highlight: "level",
    seed: 7,
    frame: { stage: round },
    setup: {
      gold,
      level,
      xp,
      shop,
      // One copy of each fights; the rest of each pair waits on the bench.
      bench: pairs.flatMap((unit) => Array.from({ length: owned - 1 }, () => ({ unit }))),
      board,
      rerollShops: [[null, pairs[0]], [null, null, null, pairs[1]]],
    },
    tasks: [
      {
        instruction: "Level up or reroll? Make your move.",
        why: `It's ${round}, when most players reach level ${level + 1}, and your board levels up as usual. You own ${owned} copies each of ${both}: one of each fights, and the other waits on your bench. You have ${gold} gold.`,
        hint: `Use the lesson's test. On a board that levels up, level on pace even without a perfect unit to add, because pairs alone don't mean roll. Press Buy XP, then put a unit in the new slot. A second copy from your bench works, or a unit from the shop.`,
        praise: `Leveling was the right buy. Level ${level + 1} around ${round} keeps your board as big as the boards you meet, and one more unit fights at once. Keep the gold above ${rules.maxInterestGold} for level 8 and the big roll in stage ${bigRollStage}. ${ROLL_INSTEAD}`,
        done: (s, _p, start) => filled(s, start),
        notQuite: (s, _p, start) => {
          if (!s || !start || filled(s, start)) return null;
          if (leveled(s, start)) return "The new slot is empty, so your board isn't stronger yet. Put a unit in it: a second copy from your bench works, or a unit from the shop.";
          if (s.counts.rerolls < 1) return null;
          const next = s.gold >= rules.xpCost ? "You still have gold to level." : "Press Start over and try the other move.";
          return `Pairs alone don't mean roll on a board that levels up. At ${round} most players reach level ${level + 1}, so staying behind leaves your board smaller than the boards you meet. ${next}`;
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
 * (a tank) in front of it on the same side of the board, that is in a row
 * nearer the front, and in the next column or the same half. A tank pulled
 * back to stand beside the carry does not count (owner, 2026-11-16: the front
 * line protects the carry; tanks are never pulled back beside it).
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
      p.row < carry.row &&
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
        why: `${melee.name} is melee, so it fights up close. It should meet the enemy first. The front rows are the top two rows, nearest the enemy side.`,
        hint: `Press ${melee.name} in the bottom row, then press any space in the top two rows.`,
        praise: "Tough melee units in front take the first hits.",
        done: (s) => FRONT_ROWS.includes(onBoardAt(s, melee.id)?.row ?? -1),
        notQuite: (s, _p, start) =>
          moved(s, start, melee.id) && !FRONT_ROWS.includes(onBoardAt(s, melee.id)?.row ?? -1)
            ? "That's still one of the back rows. The front rows are the top two, nearest the enemy."
            : null,
      },
      {
        instruction: `Move ${ranged.name} to the back, guarded by ${melee.name}.`,
        why: `${ranged.name} is ranged, so it attacks from a distance. It is safer in the back rows. Keep ${melee.name} in front of it, on the same side. Then enemies reach ${melee.name} first.`,
        hint: `Press ${ranged.name}, then press a space in the bottom two rows, behind ${melee.name}, on the same side.`,
        praise: `${ranged.name} is safe in the back, with ${melee.name} guarding it to take the first hits.`,
        done: (s) => guarded(s, ranged.id),
        notQuite: (s, _p, start) => {
          const carry = onBoardAt(s, ranged.id);
          if (!carry || !moved(s, start, ranged.id)) return null;
          if (!BACK_ROWS.includes(carry.row)) return "That's still one of the front rows. The back rows are the bottom two.";
          return `${ranged.name} is in the back, but ${melee.name} isn't in front of it. So nothing guards it. Move it behind ${melee.name}, on the same side.`;
        },
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Lesson 9: one game in six moments

/** Interest at the end of a round on `gold` held (data/rules.json): one step per full `interestPerGold`, capped. */
export function interestFor(gold: number): number {
  return Math.min(Math.floor(Math.max(0, gold) / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);
}

/** The coach's answer to End the round for this moment, or a plain fallback when the moment judges nothing. */
export function endRoundReply(plan: PracticePlan, now: SandboxState, start: SandboxState): Reply {
  if (plan.judge) return plan.judge(now, start);
  return { well: `You end the round on ${now.gold} gold, so you earn +${interestFor(now.gold)} interest.`, notQuite: null };
}

/** How far above the lowest health the damage rules allow a losing-streak moment sits (lib/game/player-damage healthRange), so it stays clear of both health-band edges. */
const LOW_ABOVE_FLOOR = 15;

const levelRound = levelTimingPlaceholders(getLevelling());
/** The first round of the usual timing for `level` ("3-5 or 4-1" -> "3-5"). */
const usualRound = (level: number) => (levelRound[`level${level}Round`] ?? "").split(" or ")[0];
const stageOf = (round: string) => Number(round.split("-")[0]);
const middle = Math.floor(BOARD_COLS / 2);
/** Which half of the board a column is on: -1 left, 1 right, 0 the middle column. */
const half = (col: number) => Math.sign(col - middle);

/** Traits switched on by these units on the board (each different unit once). */
function switchedOn(kit: SandboxKit, list: UnitView[]): Set<string> {
  const ids = [...new Set(list.map((u) => u.id))].map((id) => list.find((u) => u.id === id)!);
  return new Set(
    kit.traits
      .filter((t) => t.breakpoints.length > 0 && ids.filter((u) => u.traits.some((r) => r.id === t.id)).length >= t.breakpoints[0])
      .map((t) => t.id),
  );
}

/** How many different units of `list` carry the trait. */
const countOf = (list: UnitView[], traitId: string) => new Set(list.filter((u) => u.traits.some((r) => r.id === traitId)).map((u) => u.id)).size;

type Spot = { unit: UnitView; row: number; col: number; stars?: number; items?: ItemView[] };

/** The spots with clashes moved: a unit whose space is taken goes to the nearest free space in its own two rows, else anywhere free. */
function placeAll(list: Spot[]): Spot[] {
  const taken = new Set<string>();
  const key = (row: number, col: number) => `${row}-${col}`;
  return list.map((p) => {
    let { row, col } = p;
    if (taken.has(key(row, col))) {
      const front = row < BOARD_ROWS / 2;
      const rows = [row, ...Array.from({ length: BOARD_ROWS }, (_, r) => r).filter((r) => r !== row && r < BOARD_ROWS / 2 === front), ...Array.from({ length: BOARD_ROWS }, (_, r) => r).filter((r) => r < BOARD_ROWS / 2 !== front)];
      const cols = Array.from({ length: BOARD_COLS }, (_, c) => c).sort((a, b) => Math.abs(a - col) - Math.abs(b - col));
      const free = rows.flatMap((r) => cols.map((c) => ({ r, c }))).find(({ r, c }) => !taken.has(key(r, c)));
      if (free) ({ r: row, c: col } = free);
    }
    taken.add(key(row, col));
    return { ...p, row, col };
  });
}

/** Units for a shop: any of `costs`, never one in `used`, preferring ones that share no trait with `avoid` (so they pair with nothing and switch on nothing). */
function shopFill(kit: SandboxKit, used: UnitView[], costs: number[], avoid: UnitView[] = []): (UnitView | null)[] {
  const avoidTraits = new Set(avoid.flatMap((u) => u.traits.map((t) => t.id)));
  const taken = [...used];
  return costs.map((cost) => {
    const quiet = (u: UnitView) => !u.traits.some((t) => avoidTraits.has(t.id));
    const unit =
      pickUnit(kit, taken, (u) => u.cost === cost && quiet(u)) ?? pickUnit(kit, taken, (u) => u.cost === cost) ?? pickUnit(kit, taken, quiet) ?? pickUnit(kit, taken);
    if (unit) taken.push(unit);
    return unit ?? null;
  });
}

/** A unit owned at `stars` or more (board or bench). Joined copies get a new uid, so this keys on the unit's id. */
const ownsAt = (s: SandboxState, unitId: string, stars: number) => allPieces(s).some((p) => p.unit.id === unitId && p.stars >= stars);

/** The setup's board as unit list (for trait counts). */
const unitsOf = (list: Spot[]) => list.map((p) => p.unit);

type Team = NonNullable<ReturnType<typeof team>>;

/**
 * The mid-game board both stage 3 moments share: the early units on their
 * early spaces, then the first units the board's stage walk adds that the shop
 * offers at that level, on the spaces our positioning rules give them, until it fills `level`.
 */
function midBoard(ctx: PracticeContext, level: number): Spot[] | null {
  const ex = ctx.example;
  if (!ex) return null;
  const odds = shopOddsFor(level, ctx.kit.rules);
  const early = ex.early.pieces.map(at);
  const order = (ex.walk?.arrivals ?? []).map((a) => ex.final.pieces.find((p) => p.unit.id === a.id)).filter((p): p is ExamplePiece => !!p);
  const later = [...order, ...ex.final.pieces].filter(
    (p, i, all) => all.indexOf(p) === i && !early.some((e) => e.unit.id === p.unit.id) && (odds[p.unit.cost - 1] ?? 0) > 0,
  );
  const board = placeAll([...early, ...later.map(at)].slice(0, level));
  return board.length === level ? board : null;
}

/** Moment 1, stage 2: buy the third copy of a pair, then field a unit that switches on a trait. */
function openingMoment(ctx: PracticeContext, t: Team): Moment | null {
  const { kit, example } = ctx;
  if (!example) return null;
  const early = example.early.pieces;
  const copy = t.copy.unit;
  const pick = kit.traits
    .map((trait) => ({ trait, first: trait.breakpoints[0] ?? 0, members: early.filter((p) => p.unit.traits.some((r) => r.id === trait.id)) }))
    .filter((c) => c.first >= 2 && c.first <= 3 && c.members.length >= c.first && c.members.some((p) => p.unit.id !== copy.id))
    .sort((a, b) => a.first - b.first || b.members.length - a.members.length || a.trait.name.localeCompare(b.trait.name))[0];
  if (!pick) return null;
  const { trait, first } = pick;
  const joiner = [...pick.members].reverse().find((p) => p.unit.id !== copy.id)!.unit;
  // One copy of the pair fights; the trait has one unit too few on the board; others from the early board fill it to three.
  const board: Spot[] = [at(t.copy)];
  for (const p of pick.members) if (countOf(unitsOf(board), trait.id) < first - 1 && p.unit.id !== joiner.id && !board.some((b) => b.unit.id === p.unit.id)) board.push(at(p));
  for (const p of early) if (board.length < 3 && !board.some((b) => b.unit.id === p.unit.id) && p.unit.id !== joiner.id && !p.unit.traits.some((r) => r.id === trait.id)) board.push(at(p));
  const placed = placeAll(board);
  if (countOf(unitsOf(placed), trait.id) !== first - 1 || switchedOn(kit, unitsOf(placed)).has(trait.id)) return null;
  const level = placed.length + 1;
  const owned = [...unitsOf(placed), joiner];
  const [a, b, c] = shopFill(kit, [...early.map((p) => p.unit), joiner], [1, 2, 1], owned);
  const stage = stageForLevel(Math.max(level, 4));
  const s = stageOf(stage);
  const pairs = rules.copiesToUpgrade - 1;
  // A unit bought that is neither the copy nor the trait unit pairs with nothing you own.
  const stray = (st: SandboxState | null, first0: SandboxState | null) => {
    const extra = boughtPieces(st, first0).find((p) => p.unit.id !== copy.id && p.unit.id !== joiner.id);
    if (!extra || !st) return null;
    const fielded = st.board.map((q) => q.unit);
    const lights = switchedOn(kit, [...fielded, extra.unit]).size > switchedOn(kit, fielded).size;
    return `${extra.unit.name} pairs with nothing you own${lights ? "" : " and switches on no trait"}. So it adds no upgrade${lights ? "" : " or trait"}. Sell it to get its gold back: press it on your bench, then press Sell.`;
  };
  const isOn = (st: SandboxState | null) => (st ? activeTraitIds(st, kit).includes(trait.id) : false);
  const plan: PracticePlan = {
    mode: "play",
    highlight: "shop",
    seed: 91,
    frame: { stage },
    setup: {
      gold: copy.cost + joiner.cost + 1,
      level,
      shop: [a, copy, b, joiner, c],
      bench: [{ unit: copy }],
      board: placed,
    },
    tasks: [
      {
        instruction: `You own ${pairs} copies of ${copy.name}, and the shop shows a third. Buy it.`,
        why: `It's early in stage ${s}. ${rules.copiesToUpgrade} copies make a 2-star, which is often stronger than a pricier 1-star.`,
        hint: `It's the shop card with the same picture as your ${copy.name}. Press it to buy it for ${copy.cost} gold.`,
        praise: `Your ${copy.name} is 2-star now, and it stays on the board.`,
        done: (st) => (st ? ownsAt(st, copy.id, 2) : false),
        notQuite: (st, _p, first0) => stray(st, first0),
      },
      {
        instruction: `${trait.name} switches on with ${first} units, and you have ${first - 1} on the board. Buy ${joiner.name} and put it on the board.`,
        why: `${joiner.name} has ${trait.name}, and a trait counts each different unit on the board once.`,
        hint: `Press the ${joiner.name} card to buy it, then press it on your bench and press an empty space on the board. Watch the trait list.`,
        praise: `${trait.name} is on, so your opening is stronger. You may still lose a fight. A stage ${s} loss costs ${stageBaseDamage(s)} health, plus ${rules.playerDamagePerUnit} for each enemy unit left standing. That's fine while you build.`,
        done: isOn,
        notQuite: (st, _p, first0) => stray(st, first0),
      },
    ],
  };
  return { id: "opening", title: `Stage ${s}: your opening`, recalls: "Lessons 1, 4 and 5", variants: [plan] };
}

/** Moment 2, after stage 2's carousel: combine two components on one unit. */
function itemsMoment(ctx: PracticeContext, t: Team, opening: PracticePlan): Moment | null {
  const { kit, example } = ctx;
  if (!example) return null;
  const s = stageOf(opening.frame?.stage ?? stageForLevel(4));
  const stage = nextRound(`${s}-${rules.carouselRound}`);
  // Two more components from the carry's and the tank's saved items, so the storage holds only components this board uses.
  const saved = [finalPiece(example, example.carryId), finalPiece(example, example.tankId)].flatMap((p) => p?.items ?? []);
  const more = saved
    .flatMap((i) => i.recipe ?? [])
    .map((r) => kit.components.find((c) => c.id === r.id))
    .filter((c): c is ItemView => !!c && !t.parts.some((p) => p.id === c.id))
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .slice(0, 2);
  const parts = [t.parts[0], ...more.slice(0, 1), t.parts[1], ...more.slice(1)];
  if (parts.length < 4) return null;
  const board = placeAll(example.early.pieces.map((p) => ({ ...at(p), stars: p.unit.id === t.copy.unit.id ? 2 : 1 })));
  const finishedOnBoard = (st: SandboxState | null) => (st?.board ?? []).some((p) => p.items.some((i) => !i.isComponent));
  const plan: PracticePlan = {
    mode: "play",
    highlight: "items",
    seed: 92,
    frame: { stage },
    setup: { gold: rules.xpCost, level: board.length, items: parts, board },
    tasks: [
      {
        instruction: `You've collected ${countWord(parts.length)} components so far. Combine two of them on one unit.`,
        why: "Two components on the same unit join into one finished item. Components in storage don't help in any fight.",
        hint: `Press a component in the storage on the left, then a unit on the board. Then press a second component and the same unit. For example, ${t.parts[0].name} and ${t.parts[1].name} make ${t.item.name}, an item for ${t.ranged.unit.name}.`,
        praise: "A finished item. It helps that unit in every fight from now on. Make the next one as soon as your components allow.",
        // Any finished item counts; the tip on who should hold it shows only when a damage item missed the carry or a tough one sits at the back.
        praiseFor: (st) => {
          const base = "A finished item. It helps that unit in every fight from now on.";
          const misplaced = (st?.board ?? []).some((p) =>
            p.items.some(
              (i) =>
                !i.isComponent &&
                ((i.statKind === "offensive" && p.unit.id !== t.ranged.unit.id) || (i.statKind === "defensive" && !FRONT_ROWS.includes(p.row))),
            ),
          );
          return misplaced
            ? `${base} Next time, put damage items on ${t.ranged.unit.name}, your carry, and tough items on your front unit.`
            : `${base} Make the next one as soon as your components allow.`;
        },
        done: finishedOnBoard,
        notQuite: (st) => {
          if (!st || finishedOnBoard(st)) return null;
          const benchItem = st.bench.find((p) => p?.items.some((i) => !i.isComponent));
          if (benchItem) return `That item is on ${benchItem.unit.name}, on your bench. The bench doesn't fight, so move ${benchItem.unit.name} onto the board.`;
          const single = st.board.filter((p) => p.items.length === 1 && p.items[0].isComponent);
          if (single.length >= 2) return `Components join only on the same unit. ${single[0].unit.name} and ${single[1].unit.name} each hold one. Give a second component to one of them.`;
          return null;
        },
      },
    ],
  };
  return { id: "first-items", title: `Stage ${s}: first items`, recalls: "Lessons 2 and 6", variants: [plan] };
}

/** Moment 3, the middle of stage 3: save or spend on high health, then the same moment after a losing streak. */
function saveMoment(ctx: PracticeContext): Moment | null {
  const { kit, screen } = ctx;
  const level = 6;
  const board = midBoard(ctx, level);
  if (!board) return null;
  const stage = stageForLevel(level);
  const s = stageOf(stage);
  // High health: the picture's health at the start of the stage (this stage's fights so far were won).
  const healthy = healthAt(screen.players.find((p) => p.you)?.health ?? rules.startingHealth, `${s}-1`, screen.stage);
  // After a losing streak: this stage's fights so far lost, and health worked out from the lowest the damage rules allow
  // by now (lib/game/player-damage), kept clear of it. The stage is too early for the low band (spending rule 5:
  // a medium-health loss streak spends earlier when health drops).
  const streak = "L".repeat(fightRoundsBefore(stage).filter((f) => f.stage === s).length);
  const low = healthRange(stage, streak).min + LOW_ABOVE_FLOOR;
  const gold = rules.maxInterestGold - rules.xpCost;
  const step = Math.floor(gold / rules.interestPerGold) * rules.interestPerGold;
  const owned = unitsOf(board);
  const shop = shopFill(kit, owned, [1, 2, 3, 2, 1], owned);
  const loss = `A lost fight at stage ${s} costs ${stageBaseDamage(s)} health, plus ${rules.playerDamagePerUnit} for each enemy unit left standing.`;
  // The low-health version's rerolls show copies of the cheapest unit on the board, so spending can make a 2-star in every set.
  const cheap = [...board].sort((a, b) => a.unit.cost - b.unit.cost)[0].unit;
  const base = (health: number, lost: boolean, seed: number): PracticePlan => ({
    mode: "play",
    highlight: "gold",
    seed,
    frame: { stage, health, lost },
    setup: {
      gold,
      level,
      shop,
      board,
      rerollShops: [[null, cheap], [null, null, null, cheap], [cheap]],
    },
    tasks: [],
  });
  const healthyPlan: PracticePlan = {
    ...base(healthy, false, 93),
    tasks: [
      {
        instruction: `You're healthy, with ${gold} gold. Nothing on your bench pairs up. Save or spend? Make your move, then press End the round.`,
        why: `It's the middle of stage ${s}, and you're on ${healthy} health.`,
        hint: `Use the plan for stages 2 and 3: save toward ${rules.maxInterestGold} gold. Spend on level ups that keep you on pace, and on cheap copies. Pay for those copies from the gold above your last full ${rules.interestPerGold}. With high health and no pairs, a roll has no reason yet. Then press End the round.`,
        praise: "",
        done: () => false,
      },
    ],
    judge: (now, start) => {
      const interest = interestFor(now.gold);
      const kept = Math.floor(now.gold / rules.interestPerGold) >= Math.floor(start.gold / rules.interestPerGold);
      if (kept) {
        const spent = start.gold - now.gold;
        const rolled = now.counts.rerolls > start.counts.rerolls;
        return {
          well: `You end the round on ${now.gold} gold, so you earn +${interest} interest. ${
            spent > 0
              ? `You spent only the gold above ${step}, so your interest stayed the same.`
              : `Saving while you're healthy grows your gold toward ${rules.maxInterestGold}, where interest tops out at +${rules.maxInterest} a round.`
          }`,
          // Rolls on high health with no pair to finish have no purpose yet (docs/rules/spending.md, early rolls).
          notQuite: rolled
            ? `Nothing on your bench paired up, so those rolls had little to finish. On high health in stage ${s}, that gold does more saved toward ${rules.maxInterestGold}, for your levels and the big roll later.`
            : null,
        };
      }
      const lost = interestFor(start.gold) - interest;
      return {
        well: interest > 0 ? `You still earn +${interest} interest on ${now.gold} gold.` : "You looked for upgrades in the shop.",
        notQuite: `You dropped under ${step} gold, so you gave up ${lost} interest a round. ${loss} At your health, saving is the stronger call.`,
      };
    },
  };
  const lowPlan: PracticePlan = {
    ...base(low, true, 94),
    tasks: [
      {
        instruction: `Same board and ${gold} gold. But you've lost the last few fights, and you're down to ${low} health, lower than most players'. Save or spend? Make your move, then press End the round.`,
        why: `Each lost fight costs health, and more from stage ${s + 1}. ${loss}`,
        hint: `When your health drops this fast, spend some savings earlier to stop the losses. Reroll for copies of units you own, or buy experience so one more unit fights. Then press End the round.`,
        praise: "",
        done: () => false,
      },
    ],
    judge: (now, start) => {
      const spent = start.gold - now.gold;
      const upgraded = now.counts.upgrades > start.counts.upgrades;
      // A level up counts once the new slot is used: one more unit on the board.
      const leveled = now.level > start.level && now.board.length > start.board.length;
      if (now.level > start.level && !leveled && !upgraded)
        return {
          well: `You reached level ${now.level}.`,
          notQuite: "The new slot is empty, so your board isn't stronger yet. Buy a unit and put it on the board, so one more unit fights.",
        };
      if (upgraded || leveled) {
        const gain = upgraded ? "one of your units is 2-star now" : "one more unit fights";
        return {
          well: `You spent ${spent} gold, and your board is stronger now: ${gain}. At ${low} health and falling, stopping the losses matters more than interest. Interest only pays while you're still in the game.`,
          notQuite: null,
        };
      }
      if (spent > 0)
        return {
          well: "You spent gold to look for upgrades.",
          notQuite: "The gold didn't make your board stronger yet. When the shop shows copies of units you own, buy them. Or buy experience, so one more unit fights.",
        };
      return {
        well: `Holding ${now.gold} gold earns you +${interestFor(now.gold)} interest.`,
        notQuite: `At ${low} health and falling, a few heavy losses in stage ${s + 1} could knock you out. Spend some savings to stop the losses: reroll for upgrades, or level up so one more unit fights.`,
      };
    },
  };
  return { id: "save-or-spend", title: `Stage ${s}: save or spend`, recalls: "Lessons 1, 3 and 7", variants: [healthyPlan, lowPlan], twist: ["Same moment after a losing streak", "Same moment on high health"] };
}

/**
 * The usual round for level 7 on a board that levels up, shared by lesson 7's
 * Try it and lesson 9's moment 4: a full level 6 board from the practice
 * board's stage walk (`midBoard`), one Buy XP from level 7, gold above the top
 * interest step, a shop of units the board doesn't own, and the two cheapest
 * units fighting that the shop shows at this level (the pairs to tempt a roll).
 */
function levelSevenSetup(ctx: PracticeContext) {
  const { kit } = ctx;
  const level = 6;
  const board = midBoard(ctx, level);
  const round = usualRound(level + 1);
  if (!board || !round) return null;
  const owned = unitsOf(board);
  const odds = shopOddsFor(level, kit.rules);
  const pairs = owned
    .filter((u) => (odds[u.cost - 1] ?? 0) > 0)
    .sort(byCost)
    .slice(0, 2);
  if (pairs.length < 2) return null;
  return {
    level,
    board,
    round,
    owned,
    pairs,
    both: `${pairs[0].name} and ${pairs[1].name}`,
    gold: rules.maxInterestGold + rules.xpCost * 2,
    xp: Math.max(0, xpToNextLevel(level) - rules.xpPerBuy),
    shop: shopFill(kit, owned, [1, 2, 3, 2, 1], owned),
    bigRollStage: stageOf(usualRound(8)),
  };
}

/**
 * Moment 4, the usual round for level 7 on a board that levels up: one Buy XP
 * reaches it and leaves gold above the top interest step. Two pairs on the
 * bench (level first; pairs alone don't mean roll, though a roll or two with
 * the gold above the step is fine), or a unit that would switch on a trait
 * (level and field it).
 */
function levelMoment(ctx: PracticeContext): Moment | null {
  const { kit } = ctx;
  const ex = ctx.example;
  const at7 = levelSevenSetup(ctx);
  if (!at7 || !ex) return null;
  const { level, board, round, gold, xp, shop, pairs, both, owned } = at7;
  const s = stageOf(round);
  const common = (seed: number, bench: { unit: UnitView }[], rerollShops: (UnitView | null)[][]): Omit<PracticePlan, "tasks"> => ({
    mode: "play",
    highlight: "level",
    seed,
    frame: { stage: round },
    setup: { gold, level, xp, shop, bench, board, rerollShops },
  });
  // Gold above the top interest step: it pays for the level, and the rest is best kept for level 8 and the big roll (a roll or two stays within it). Copies bought are not counted.
  const aboveTop = gold - rules.maxInterestGold;
  const otherwise = ` ${ROLL_INSTEAD}`;
  const pairPlan: PracticePlan = {
    ...common(95, pairs.map((unit) => ({ unit })), [[null, pairs[0]], [null, null, null, pairs[1]]]),
    tasks: [
      {
        instruction: `Your board is full. A second copy each of ${both} waits on your bench. Level up or roll? Make your move, then press End the round.`,
        why: `It's ${round}, when most players reach level ${level + 1}, and your board levels up as usual. You have ${gold} gold.`,
        hint: `Use lesson 7's test. On a board that levels up, level on pace even without a perfect unit to add: pairs alone don't mean roll. One Buy XP reaches level ${level + 1}. After that, keep the gold above ${rules.maxInterestGold} for level 8 and the big roll in stage ${stageOf(usualRound(8))}. ${ROLL_INSTEAD}`,
        praise: "",
        done: () => false,
      },
    ],
    judge: (now, start) => {
      const rolls = now.counts.rerolls - start.counts.rerolls;
      const spent = rolls * rules.rerollCost + (now.counts.xpBought - start.counts.xpBought) * rules.xpCost;
      const found = now.counts.upgrades - start.counts.upgrades;
      const copies = found > 0 ? ` You also found ${found === 1 ? "a third copy" : "both third copies"}.` : "";
      if (now.level > start.level) {
        if (now.board.length < now.level)
          return {
            well: `You reached level ${now.level} on pace.`,
            notQuite: "The new slot is empty, so your board isn't stronger yet. Put a unit in it: a second copy from your bench works, or a unit from the shop.",
          };
        if (spent > aboveTop)
          return {
            well: `You reached level ${now.level} on pace, and one more unit fights.${copies}`,
            notQuite: `You spent ${spent} gold on experience and rolls, more than the ${aboveTop} above ${rules.maxInterestGold}. After the level, that gold is best kept for level 8 and the big roll in stage ${stageOf(usualRound(8))}, with a roll or two at most for pairs your final board keeps; more eats into those savings.`,
          };
        return {
          well: `You reached level ${now.level} on pace, and one more unit fights, while you keep the savings for level 8.${copies} Pairs alone don't call for a roll on a board that levels up, and they often finish in the big roll at 8.${otherwise}`,
          notQuite: null,
        };
      }
      if (rolls > 0)
        return {
          well: `You looked for copies of ${both}.${copies}`,
          notQuite: `Pairs alone don't mean roll on a board that levels up. It's ${round}, the usual round for level ${level + 1}, and one Buy XP gets you there with gold above ${rules.maxInterestGold} to spare. Each roll at level ${level} delays levels ${level + 1} and 8.`,
        };
      return {
        well: `You kept full interest on ${now.gold} gold.`,
        notQuite: `It's ${round}, the usual round for level ${level + 1}, and one Buy XP gets you there while you keep full interest. Staying a level behind leaves your board smaller than the boards you meet.`,
      };
    },
  };
  // The other bench: a unit from the board's own plan that would switch on a trait one unit short on this board.
  const before = switchedOn(kit, owned);
  const pool = [...ex.early.pieces, ...ex.final.pieces].map((p) => p.unit).filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i);
  const found = kit.traits
    .filter((tr) => (tr.breakpoints[0] ?? 0) >= 2 && !before.has(tr.id) && countOf(owned, tr.id) === tr.breakpoints[0] - 1)
    .flatMap((tr) => pool.filter((u) => !owned.some((o) => o.id === u.id) && u.traits.some((r) => r.id === tr.id)).map((unit) => ({ trait: tr, unit })))
    .sort((a, b) => a.unit.cost - b.unit.cost || a.trait.name.localeCompare(b.trait.name))[0];
  const variants = [pairPlan];
  if (found) {
    const { trait, unit } = found;
    const isOn = (st: SandboxState) => activeTraitIds(st, kit).includes(trait.id);
    variants.push({
      ...common(96, [{ unit }], []),
      tasks: [
        {
          instruction: `Your board is full. ${unit.name} waits on your bench. Level up or roll? Make your move, then press End the round.`,
          why: `It's ${round}, when most players reach level ${level + 1}, and your board levels up as usual. You have ${gold} gold.`,
          hint: `Use lesson 7's test. It's the usual round for level ${level + 1}, and a unit on your bench that would switch on a trait makes the level count even more. ${unit.name} has ${trait.name}, and you have ${countOf(owned, trait.id)} of the ${trait.breakpoints[0]} it needs.`,
          praise: "",
          done: () => false,
        },
      ],
      judge: (now, start) => {
        const leveled = now.level > start.level;
        const rolled = now.counts.rerolls > start.counts.rerolls;
        if (leveled && isOn(now))
          return {
            well: `You reached level ${now.level} on pace, and ${unit.name} on the board switches on ${trait.name}.${otherwise}`,
            notQuite: now.gold < rules.maxInterestGold ? `You dropped under ${rules.maxInterestGold} gold, so your interest fell to +${interestFor(now.gold)}.` : null,
          };
        if (leveled)
          return { well: `You reached level ${now.level} on pace.`, notQuite: `Move ${unit.name} onto the board. Filling the new slot is what switches on ${trait.name}.` };
        if (rolled)
          return {
            well: now.gold >= rules.maxInterestGold ? "You kept full interest while you looked." : "You looked for upgrades in the shop.",
            notQuite: `It's the usual round for level ${level + 1}, and each roll at level ${level} delays it. Leveling lets ${unit.name} fight, and that switches on ${trait.name}.`,
          };
        // Swapped in without a level: the trait is on, but a unit came off the board for it.
        if (isOn(now))
          return {
            well: `${unit.name} is on the board, and ${trait.name} is on.`,
            notQuite: `A unit came off to make room, so your board is no bigger. It's the usual round for level ${level + 1}: level up so both fight.`,
          };
        return {
          well: `You kept full interest on ${now.gold} gold.`,
          notQuite: `${unit.name} on your bench would switch on ${trait.name}, but your board is full. Level up so it can fight.`,
        };
      },
    });
  }
  return { id: "level-or-roll", title: `Stage ${s}: level up or roll`, recalls: "Lessons 3, 5 and 7", variants, twist: variants.length > 1 ? ["Same moment, other bench", "Same moment, other bench"] : undefined, seeded: true };
}

/** The late board: the final board's units at 1 star on the spaces our positioning rules give them, one short when it has more than `level` 8 allows. */
function lateBoard(ctx: PracticeContext): { board: Spot[]; carry: UnitView; tank: UnitView } | null {
  const ex = ctx.example;
  if (!ex) return null;
  const carry = finalPiece(ex, ex.carryId);
  const tank = finalPiece(ex, ex.tankId);
  if (!carry || !tank || !carry.unit.ranged || tank.unit.ranged) return null;
  const level = 8;
  const others = ex.final.pieces.filter((p) => p !== carry && p !== tank).sort((a, b) => a.unit.cost - b.unit.cost);
  const board = placeAll([tank, carry, ...others].slice(0, level).map((p) => ({ ...at(p), stars: 1, items: p.items })));
  return { board, carry: carry.unit, tank: tank.unit };
}

/** Moment 5, stage 4: tank in front, carry in the back on the side their strongest units won't attack, guarded. */
function positionMoment(ctx: PracticeContext): Moment | null {
  const late = lateBoard(ctx);
  if (!late) return null;
  const { carry, tank } = late;
  const saved = late.board.find((p) => p.unit.id === carry.id)!;
  // The marker goes on the side the carry's space is not on.
  const side: "left" | "right" = half(saved.col) < 0 ? "right" : "left";
  const near = side === "left" ? [0, 1, 2] : [6, 5, 4];
  const others = late.board.filter((p) => p.unit.id !== carry.id && p.unit.id !== tank.id);
  const melee = others.filter((p) => !p.unit.ranged);
  const ranged = others.filter((p) => p.unit.ranged);
  // Every other unit stands on the marked side, never in the middle column, so only the tank can guard the far side.
  const frontSpots = [0, 1].flatMap((row) => near.map((col) => ({ row, col })));
  const backSpots = [3, 2].flatMap((row) => near.map((col) => ({ row, col })));
  if (melee.length > frontSpots.length || ranged.length > backSpots.length - 1) return null;
  const board: Spot[] = [
    ...melee.map((p, i) => ({ ...p, ...frontSpots[i] })),
    ...ranged.map((p, i) => ({ ...p, ...backSpots[i] })),
    // The mistake: the carry in front in the middle, the tank at the back on the marked side.
    { unit: carry, row: 0, col: middle, stars: 1 },
    { unit: tank, ...backSpots[ranged.length], stars: 1 },
  ];
  const level = board.length;
  const stage = stageForLevel(level);
  const s = stageOf(stage);
  const sideWord = side === "left" ? "left" : "right";
  const farWord = side === "left" ? "right" : "left";
  const on = (st: SandboxState, id: string) => st.board.find((p) => p.unit.id === id);
  const plan: PracticePlan = {
    mode: "play",
    // No part picked: the board's tag would sit on the enemy marker.
    seed: 97,
    frame: { stage },
    enemySide: side,
    setup: { gold: rules.xpCost, level, board: placeAll(board) },
    tasks: [
      {
        instruction: `In the next fight, their strongest units will attack your ${sideWord} side. Your carry and main tank are out of position. Set up for the fight, then press End the round.`,
        why: `Put ${tank.name}, your main tank, in the front rows. Put ${carry.name}, your carry, in the back rows on the ${farWord}, guarded. When you scout, their board is shown from their side, flipped, so those units look like they stand on the ${farWord}.`,
        hint: `Press a unit, then a space. Put ${carry.name} in one of the bottom two rows on the ${farWord}. Put ${tank.name} in the top two rows, in front of it on the same side.`,
        praise: "",
        done: () => false,
      },
    ],
    judge: (now) => {
      const c = on(now, carry.id);
      const k = on(now, tank.id);
      const tankFront = Boolean(k && FRONT_ROWS.includes(k.row));
      const carryBack = Boolean(c && BACK_ROWS.includes(c.row));
      const away = Boolean(c && half(c.col) === (side === "left" ? 1 : -1));
      const safe = guarded(now, carry.id);
      if (tankFront && carryBack && away && safe)
        return {
          well: `${tank.name} stands in front. ${carry.name} is in the back on the ${farWord}, with a tank in front of it. Their strongest units have to get through your front line before they reach your carry.`,
          notQuite: null,
        };
      const well =
        carryBack && away
          ? `${carry.name} is in the back on the ${farWord}, the side their strongest units won't attack.`
          : tankFront
            ? `${tank.name} is in the front rows, where it takes the first hits.`
            : carryBack
              ? `${carry.name} is out of the front rows.`
              : "Your whole team is on the board, ready to fight.";
      const notQuite = !c
        ? `${carry.name} isn't on the board, so it can't fight. Put it back in the back rows.`
        : !k
          ? `${tank.name} isn't on the board, so nothing takes the first hits. Put it in the front rows.`
          : !tankFront
            ? `${tank.name} is your main tank. It belongs in the top two rows, where it takes the first hits.`
            : !carryBack
              ? `${carry.name} is still in the front rows. A ranged carry attacks from the bottom two rows, where it lasts longer.`
              : !away
                ? `${carry.name} stands on the side their strongest units will attack, so they reach it first. Move it to the ${farWord}.`
                : `Nothing guards ${carry.name}. Move ${tank.name} in front of it, on the same side.`;
      return { well, notQuite };
    },
  };
  return { id: "position", title: `Stage ${s}: position for the fight`, recalls: "Lesson 8", variants: [plan] };
}

/** Moment 6, stage 5 on low health with gold above full interest: spend it, carry and main tank first. */
function lateMoment(ctx: PracticeContext): Moment | null {
  const { kit } = ctx;
  const late = lateBoard(ctx);
  if (!late) return null;
  const { board, carry, tank } = late;
  const round = usualRound(9);
  if (!round) return null;
  const stage = nextRound(round);
  const s = stageOf(stage);
  // About one lost fight from being knocked out.
  const health = lossDamage(s, 2);
  const gold = rules.maxInterestGold + carry.cost + tank.cost;
  const owned = unitsOf(board);
  const [a, b, c, d] = shopFill(kit, owned, [2, 3, 4, 3], []);
  const plan: PracticePlan = {
    mode: "play",
    highlight: "shop",
    seed: 98,
    frame: { stage, health, lost: true },
    setup: {
      gold,
      level: board.length,
      shop: [a, b, tank, c, d],
      bench: [{ unit: carry }, { unit: tank }],
      board,
      // The carry's copy shows on the first rerolls (and the tank's after), so it is findable in every set.
      rerollShops: [[null, null, carry], [carry], [null, null, null, tank]],
    },
    tasks: [
      {
        instruction: `You're down to ${health} health, with ${gold} gold. A second copy of ${carry.name} and of ${tank.name} waits on your bench. Spend your gold, then press End the round.`,
        why: `It's ${stage}. Upgrade ${carry.name} and ${tank.name} first, because they hold your best items.`,
        hint: `Buy the ${tank.name} in the shop, then reroll until a ${carry.name} shows up and buy it. A third copy makes a 2-star.`,
        praise: "",
        done: () => false,
      },
    ],
    judge: (now, start) => {
      const carryUp = ownsAt(now, carry.id, 2);
      const tankUp = ownsAt(now, tank.id, 2);
      const spent = start.gold - now.gold;
      const wasted = "Gold you hold when you're knocked out is wasted.";
      if (carryUp && tankUp)
        return {
          well: `${carry.name} and ${tank.name} are both 2-star now, so the units holding your best items got stronger. ${
            now.gold >= rules.rerollCost ? `You still hold ${now.gold} gold. Keep rolling or level up. ${wasted}` : `Spending it all was right. ${wasted}`
          }`,
          notQuite: null,
        };
      if (carryUp || tankUp) {
        const up = carryUp ? carry : tank;
        const down = carryUp ? tank : carry;
        return { well: `${up.name} is 2-star now.`, notQuite: `${down.name} is still 1-star. Keep rolling for its copy. At ${health} health, the next loss could knock you out. ${wasted}` };
      }
      return {
        well: spent > 0 ? `You spent ${spent} gold on your team.` : "Your board is set up and ready to fight.",
        notQuite: `At ${health} health, the next loss could knock you out. ${wasted} Spend it on ${carry.name} and ${tank.name} first: buy the ${tank.name} in the shop, then reroll for ${carry.name}.`,
      };
    },
  };
  return { id: "late-game", title: `Stage ${s}: spend it`, recalls: "Lessons 1, 4 and 9", variants: [plan] };
}

/**
 * Lesson 9, "Your first-game gameplan": a practice round on made-up moments
 * that walks one game in six moments, using lessons 1 to 8 on the lesson's own
 * timeline (save in stages 2 and 3, the big roll at level 8 in stage 4, spend
 * freely from stage 5, and spend earlier on low health). Each moment has its
 * own setup and frame (stage, health, level), one task or one choice, and,
 * where a verdict is needed, the coach's End the round press. Units come from
 * the practice board's early and final boards; rerolls that must find a copy
 * use fixed shops, so every set works. A moment the set cannot fill is left out.
 */
function firstGamePlan(ctx: PracticeContext): PracticePlan | null {
  const t = team(ctx);
  if (!t) return null;
  const opening = openingMoment(ctx, t);
  const moments = [
    opening,
    opening ? itemsMoment(ctx, t, opening.variants[0]) : null,
    saveMoment(ctx),
    levelMoment(ctx),
    positionMoment(ctx),
    lateMoment(ctx),
  ].filter((m): m is Moment => m !== null);
  if (moments.length === 0) return null;
  return { ...moments[0].variants[0], moments };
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
        why: `${guard.name} gives ${listWords(guard.statWords!)}, which helps a unit stay standing.`,
        hint: `Press ${guard.name} in the item storage, then press ${melee.name} in the front row.`,
        praise: `${melee.name} stands in front and takes the hits, so it gets the most from it.`,
        done: (s) => holds(s, melee.id, guard.id),
      },
      {
        instruction: `Give ${hit.name} to your damage dealer.`,
        why: `${hit.name} gives ${listWords(hit.statWords!)}, which adds damage.`,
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
        instruction: "Slam an item: give both components to one unit on the board.",
        why: `Components sitting in storage don't help in any fight. ${parts.first.name} and ${parts.second.name} make ${parts.result.name} right now.`,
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
