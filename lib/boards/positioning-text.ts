import { BOARD_COLS, BOARD_ROWS } from "@/lib/game/sandbox";
import { baseName } from "@/lib/sets/catalog";
import type { BoardPiece } from "./derive";
import { BUILD_STEPS, diveOf, hexesTouch, itemKind, sideOf, type BuildStepId, type Formation, type Hex, type Layout, type ReasonCode, type Side } from "./positioning";

/**
 * The guided positioning board's words: the three build steps' titles and
 * their one-line reasons, worded for this board from its layout's reason
 * codes (lib/boards/positioning) and the units' own facts (role, items,
 * ability text), plus every unit's spot in build order. Built on the server
 * (lib/boards/detail) so the browser gets text, not the rules behind it.
 * Nothing is named here: names come from the board's units.
 */

/** What the words read about one unit on the board. */
export type UnitFacts = {
  name: string;
  ability: string | null;
  /** Whole items with damage stats (an item with damage and defensive stats counts in both). */
  damageItems: number;
  /** Whole items with defensive stats. */
  defensiveItems: number;
};

/** One unit on the guided board, in the order a guided build adds it. */
export type GuidedUnit = {
  /** Index of the unit in the board's `pieces`. */
  piece: number;
  /** The hex it stands on, as a list (one hex for every unit, a unit that takes two team spaces too). */
  hexes: Hex[];
  step: BuildStepId;
  role: "carry" | "tank" | null;
};

export type GuidedStep = { id: BuildStepId; title: string; line: string };

export type GuidedLayout = {
  side: Side;
  units: GuidedUnit[];
  steps: GuidedStep[];
};

/** A board piece's facts for the words. */
export function unitFacts(piece: Pick<BoardPiece, "unit" | "items">): UnitFacts {
  const kinds = piece.items.map((i) => itemKind(i.statWords));
  return {
    name: baseName(piece.unit.name),
    ability: piece.unit.ability?.text ?? null,
    damageItems: kinds.filter((k) => k === "offensive" || k === "mixed").length,
    defensiveItems: kinds.filter((k) => k === "defensive" || k === "mixed").length,
  };
}

/** The three build steps' titles, in order (owner, 2026-11-16). */
export const STEP_TITLES: Record<BuildStepId, string> = {
  front: "Build the frontline",
  carry: "Position and protect your carries",
  rest: "Position the remaining units to maximize the composition",
};

/** A unit as the step lines read it: its spot, step and role, why the engine put it there, and who it stands beside on purpose. */
export type LineUnit = GuidedUnit & { reason: ReasonCode; neighbor: string | null; unitId: string };

const listNames = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/*
 * Where a unit stands, in the step lines' words. Every word about a unit's spot (behind, beside, next to, a corner,
 * a side, a row) is read from the hex it stands on in the final layout, never from why the engine first put it
 * there: an owner's hand move (`applyOwnerMoves`) keeps a unit's reason and build step, so only its hex says where it is.
 */
/** A row as seen from the front: how far back it is. */
const ROWS_BACK = ["in the front row", "one row back", "two rows back", "in the back row"] as const;
/** A row by name, front to back. */
const ROW_NAME = ["front", "second", "third", "back"] as const;
/** A hex's column on the picture, where odd rows sit half a hex to the right. */
const screenX = (h: Hex) => h.col + (h.row % 2) / 2;
/** Whether `b` stands directly behind `a` on the picture: in a row nearer the back edge, at most half a hex across. */
export function standsBehind(b: Hex, a: Hex): boolean {
  return b.row > a.row && Math.abs(screenX(b) - screenX(a)) <= 0.5;
}
const isEdge = (h: Hex) => h.col === 0 || h.col === BOARD_COLS - 1;
const isBackCorner = (h: Hex) => h.row === BOARD_ROWS - 1 && isEdge(h);
const isFarBackCorner = (h: Hex, side: Side) => h.row === BOARD_ROWS - 1 && h.col === (side === "left" ? BOARD_COLS - 1 : 0);
/** Whether a column is on the carry side (the middle column counts as either). */
const onCarrySide = (h: Hex, side: Side) => sideOf(h.col) !== (side === "left" ? "right" : "left");

/**
 * The three build steps' titles and their one-line reasons, worded for this board from the units the
 * layout actually picked for each step (lib/boards/positioning). Default positions only: nothing here
 * adapts to an opponent (owner, 2026-11-16).
 */
/** Why a lone anchor suits its spot, as a sentence, from the formation's reason. */
const LONE_WHY: Record<Formation["why"], string> = {
  "tank-carry": "It is a tank that also holds damage items, so it deals its damage while it takes the hits.",
  "rewards-hits": "Its ability pays off when the enemy focuses it.",
  board: "It holds the tank items, so it can take that pressure.",
  "melee-flank": "It holds the tank items, so it can take that pressure.",
  default: "It holds the tank items, so it can take that pressure.",
};

export function stepLines(
  units: readonly LineUnit[],
  facts: (index: number) => UnitFacts,
  formation?: Pick<Formation, "front" | "why"> & Partial<Pick<Formation, "carrySpot">>,
  side: Side = "left",
): GuidedStep[] {
  const name = (u: LineUnit) => facts(u.piece).name;
  const at = (u: LineUnit) => u.hexes[0];
  const touch = (a: LineUnit, b: LineUnit) => a !== b && hexesTouch(at(a), at(b));
  const stepOf = (u: LineUnit) => BUILD_STEPS.indexOf(u.step);
  /** A unit's spot from its hex: its row, its side and an ally it touches that is already on the board by its step (so the picture at that step shows both). */
  const whereIs = (u: LineUnit) => {
    const h = at(u);
    const s = sideOf(h.col);
    const sideWords = s === null ? " in the middle" : s === side ? " on your carry's side" : " on the far side";
    const by = units.find((o) => touch(o, u) && stepOf(o) <= stepOf(u));
    return `${ROWS_BACK[h.row]}${sideWords}${by ? `, next to ${name(by)}` : ""}`;
  };
  const front = units.filter((u) => u.step === "front");
  const carry = units.find((u) => u.role === "carry");
  const carryName = carry ? name(carry) : null;
  const tank = units.find((u) => u.role === "tank");
  const tankFacts = tank ? facts(tank.piece) : null;
  const beside = carry ? units.find((u) => u.neighbor === carry.unitId && u.step === "carry" && touch(u, carry)) : undefined;
  const seconds = units.filter((u) => u.reason === "SECOND_CARRY" && u !== beside);
  const dive = carry && (carry.reason === "ASSASSIN_BY_ABILITY" || carry.reason === "DIVER_BY_ABILITY") ? diveOf(facts(carry.piece).ability) : null;

  const anchor = front.find((u) => u.reason === "FRONT_ANCHOR" || u.reason === "FRONT_CARRY");
  const wings = front.filter((u) => u.reason === "SECOND_LINE");
  // The second line "behind" the anchor: the wings two rows back that reach the one directly behind it through wings they touch.
  const behind = anchor ? wings.filter((u) => at(u).row === at(anchor).row + 2 && standsBehind(at(u), at(anchor))) : [];
  for (let grew = behind.length > 0; grew; ) {
    grew = false;
    for (const u of wings) {
      if (!behind.includes(u) && at(u).row === at(behind[0]).row && behind.some((b) => touch(b, u))) {
        behind.push(u);
        grew = true;
      }
    }
  }
  const wingClauses = [
    ...(behind.length > 0 ? [`${listNames(wings.filter((u) => behind.includes(u)).map(name))} ${behind.length === 1 ? "waits" : "wait"} two rows back, behind it`] : []),
    ...wings.filter((u) => !behind.includes(u)).map((u) => `${name(u)} waits ${whereIs(u)}`),
  ];
  const joins = wingClauses.length > 1 ? "they join" : wings.length === 1 ? "joins" : "join";
  const tankInFront = (t: LineUnit) => at(t).row === 0 && onCarrySide(at(t), side);
  const splitMain = formation?.front === "split" && tank && front.includes(tank) && tankInFront(tank) ? tank : null;
  const splitRest = front.filter((u) => u !== splitMain);
  const splitHolds = splitRest.every((u) => at(u).row === 0 && !onCarrySide(at(u), side));
  // A wall: the front-step units in the front row form it; any other front-step unit is placed by its own spot.
  const wall = front.filter((u) => at(u).row === 0);
  const offWall = front.filter((u) => at(u).row !== 0);
  const offWallLine = offWall.map((u) => ` ${name(u)} waits ${whereIs(u)}.`).join("");
  const frontLine = anchor
    ? `${name(anchor)} stands alone ${Math.abs(at(anchor).col - (BOARD_COLS - 1) / 2) <= 1 ? "in the middle of the front row" : "in the front row"}, so the enemy's first attacks and spells all land on it. ${LONE_WHY[formation?.why ?? "default"]}${
        wingClauses.length > 0 ? ` ${wingClauses.join(", and ")}, so ${name(anchor)} stays the nearest target, and ${joins} the fight fresh.` : ""
      }`
    : splitMain && front.length > 1 && splitHolds
      ? `${name(splitMain)} stands in front of your carry's side, and ${listNames(splitRest.map(name))} ${front.length === 2 ? "holds" : "hold"} the far side, so your carry's flank is not where the crowd forms.`
      : front.length === 0
      ? "No unit here is built to tank, so the fighters just behind take the first hits."
      : front.length === 1
        ? `${name(front[0])} is the only unit built to take hits, so it holds the front alone and the fighters stay close behind it.`
        : wall.length === 0
          ? `${listNames(front.map(name))} are the units built to take hits.${offWallLine}`
          : `${wall.length > 3 && tank && wall.includes(tank) && tankInFront(tank) ? `${name(tank)} leads a front row of ${wall.length} units, standing in front of your carry's side` : `${listNames(wall.map(name))} ${wall.length === 1 ? "holds the front row" : "form one front row"}${tank && wall.includes(tank) && wall.length > 1 && tankInFront(tank) ? `, with ${name(tank)} in front of your carry's side` : ""}`}, so ${wall.length === 1 ? "it takes" : "they take"} the first hits${
              wall.some((u) => u.reason === "FRONT_FIGHTER") ? ". Fighters join the line because the board is short on tanks" : ""
            }.${offWallLine}`;

  let carryLine: string;
  if (!carry) {
    // No damage carry: when the main tank holds the items (the Items list marks it "Tank"), say so rather than "no carry".
    carryLine =
      tankFacts && tankFacts.damageItems + tankFacts.defensiveItems > 0
        ? `${tankFacts.name} holds this board's items as its main tank, so it stays in front while the rest of the team deals the damage.`
        : "No unit on this board holds damage items, so there is no carry to hide.";
  } else if (carry.reason === "FRONT_CARRY") carryLine = `${carryName} is the carry and the front line at once, so the units behind it are there to keep it fighting.`;
  else if (dive === "rush") carryLine = `${carryName}'s ability charges into a group, so it starts in the ${ROW_NAME[at(carry).row]} row, close to the fight.`;
  else if (dive === "leap") carryLine = `${carryName}'s ability leaps onto a far or weak enemy, so it starts ${isEdge(at(carry)) ? "on the edge of your board" : "on your carry's side"}, ready to jump.`;
  else if (carry.reason === "SECOND_MELEE_CARRY") {
    const byTank = tank && carry.neighbor === tank.unitId && touch(carry, tank) && at(tank).row < at(carry).row ? name(tank) : null;
    carryLine =
      formation?.carrySpot === "back-corner"
        ? `${carryName} fights up close, but it starts in ${isBackCorner(at(carry)) ? "the back corner" : "the back row"} on your carry's side, out of reach of the enemy's opening attacks, and joins once the enemy is busy with your front line.`
        : formation?.carrySpot === "held-back"
          ? `${carryName} fights up close, but it starts in the third row on your carry's side, so the enemy commits to your front line first; it reaches the fight a step later.`
          : formation?.front === "lone" && !byTank
            ? `${carryName} fights up close, but with one tank alone in front it waits in the third row on your carry's side with the others, so the enemy hits the tank first; it reaches the fight two steps later.`
            : `${carryName} fights up close, so it starts in the second row, right behind ${byTank ?? "your front line"}.`;
  } else {
    const h = carry.hexes[0];
    const corner = isEdge(h);
    const spot = corner
      ? h.row === BOARD_ROWS - 1
        ? "a back corner"
        : h.row >= 2
          ? "the edge of your back rows"
          : `the edge of the ${ROW_NAME[h.row]} row`
      : h.row === BOARD_ROWS - 1 && (h.col === 1 || h.col === BOARD_COLS - 2)
        ? "the back row, a step in from the edge"
        : `the ${ROW_NAME[h.row]} row on your carry's side`;
    const with_ = !beside
      ? corner
        ? ", behind your front line and as far from the enemy as it can get"
        : ", behind your front line, where its reach covers more of the board"
      : beside.reason === "SECOND_CARRY"
        ? `, with ${name(beside)} beside it as a second damage dealer behind the same front line`
        : `, with ${name(beside)} beside it so its help reaches the carry`;
    carryLine = `${carryName} holds the damage items, so it goes in ${spot}${with_}.`;
  }
  if (seconds.length > 0) carryLine += ` ${listNames(seconds.map(name))} also ${seconds.length === 1 ? "deals" : "deal"} damage, so ${seconds.length === 1 ? "it stands" : "they stand"} where ${seconds.length === 1 ? "it" : "they"} can hit early.`;

  const farCorner = units.find((u) => u.reason === "BACK_FAR_CORNER");
  const extras = [
    farCorner && isFarBackCorner(at(farCorner), side) ? `${name(farCorner)} in the far back corner, since its help reaches allies from anywhere and the corner keeps it safe longest` : null,
    units.some((u) => u.reason === "POSITION_EFFECT") ? "units whose trait or item helps their neighbors stand where the most allies gain from it" : null,
  ].filter((x): x is string => x !== null);
  const restLine = `Everyone else goes where they help most: fighters close behind the front line, ranged units spread out in the back${extras.length > 0 ? `, ${extras.join(", and ")}` : ""}.`;

  return [
    { id: "front", title: STEP_TITLES.front, line: frontLine },
    { id: "carry", title: STEP_TITLES.carry, line: carryLine },
    { id: "rest", title: STEP_TITLES.rest, line: restLine },
  ];
}

/**
 * A board's guided positioning, from its layout (lib/boards/positioning) and its pieces (in the
 * layout's input order, as lib/boards/derive builds them): every unit in build order, and the three steps.
 */
export function guidedLayout(board: { pieces: readonly Pick<BoardPiece, "unit" | "items">[]; layout: Layout }): GuidedLayout {
  const { layout } = board;
  const all = board.pieces.map(unitFacts);
  const facts = (i: number) => all[i];
  const indexOf = (id: string | null) => (id === null ? null : (layout.placements.find((p) => p.unitId === id)?.index ?? null));
  const carry = indexOf(layout.carryId);
  const tank = indexOf(layout.tankId);

  // Build order from the layout's steps (unit ids in order); a repeated unit takes the next copy.
  const used = new Set<number>();
  const ordered = BUILD_STEPS.flatMap((step) =>
    (layout.steps.find((s) => s.id === step)?.unitIds ?? []).flatMap((id) => {
      const p = layout.placements.find((q) => q.unitId === id && q.step === step && !used.has(q.index));
      if (!p) return [];
      used.add(p.index);
      return [p];
    }),
  );
  const rest = layout.placements.filter((p) => !used.has(p.index));
  const placed = [...ordered, ...rest].map((p) => ({
    piece: p.index,
    unitId: p.unitId,
    hexes: p.hexes,
    step: p.step,
    reason: p.reason,
    neighbor: p.neighbor,
    role: p.index === carry ? ("carry" as const) : p.index === tank ? ("tank" as const) : null,
  }));
  return {
    side: layout.side,
    units: placed.map(({ piece, hexes, step, role }) => ({ piece, hexes, step, role })),
    steps: stepLines(placed, facts, layout.formation, layout.side),
  };
}
