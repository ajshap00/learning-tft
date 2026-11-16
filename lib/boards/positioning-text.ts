import { baseName } from "@/lib/sets/catalog";
import type { BoardPiece } from "./derive";
import { BUILD_STEPS, diveOf, itemKind, type BuildStepId, type Hex, type Layout, type ReasonCode, type Side } from "./positioning";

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

/** The three build steps' titles and their one-line reasons, worded for this board. `sturdyCover`: the carry's cover is sturdy (lib/boards/positioning `Placement.sturdy`). */
export function stepLines(units: readonly (GuidedUnit & { reason: ReasonCode })[], facts: (index: number) => UnitFacts, sturdyCover = false): GuidedStep[] {
  const front = units.filter((u) => u.step === "front");
  const carry = units.find((u) => u.role === "carry");
  const carryName = carry ? facts(carry.piece).name : null;
  const cover = units.find((u) => u.reason === "PROTECT_CARRY");
  const tank = units.find((u) => u.role === "tank");
  const tankFacts = tank ? facts(tank.piece) : null;
  const dive = carry && (carry.reason === "ASSASSIN_BY_ABILITY" || carry.reason === "DIVER_BY_ABILITY") ? diveOf(facts(carry.piece).ability) : null;
  const carryLine = !carry
    ? // No damage carry: when the main tank holds the items (the Items list marks it "Tank"), say so rather than "no carry".
      tankFacts && tankFacts.damageItems + tankFacts.defensiveItems > 0
      ? `${tankFacts.name} holds this board's items as its main tank, so it stays in front while the rest of the team deals the damage.`
      : "No unit on this board holds damage items, so there is no carry to hide."
    : dive === "rush"
      ? `${carryName}'s ability charges into a group, so it starts in the second row, close to the fight.`
      : dive === "leap"
        ? `${carryName}'s ability leaps onto a far or weak enemy, so it starts in the second row, ready to jump.`
        : carry.reason === "SECOND_MELEE_CARRY"
          ? `${carryName} fights up close, so it starts in the second row, right behind your front line.`
          : cover
            ? `${carryName} holds the damage items, so it goes in a back corner with ${sturdyCover ? "a sturdy unit" : "a teammate"} beside it.`
            : `${carryName} holds the damage items, so it goes in a back corner, as far from the enemy as it can get.`;
  return [
    {
      id: "front",
      title: "Set your front line",
      line: front.length > 0 ? "Tanks and sturdy units go in front, so they take the first hits." : "No unit here is built to tank, so the fighters take the first hits.",
    },
    { id: "carry", title: "Protect your carry", line: carryLine },
    {
      id: "rest",
      title: "Fill the rest",
      line: units.some((u) => u.reason === "BACK_FAR_CORNER")
        ? "Everyone else goes where their job wants them: fighters close behind the tanks, ranged units in the back, with one in the far corner so a single attack can't reach them all."
        : "Everyone else goes where their job wants them: fighters close behind the tanks, ranged units in the back.",
    },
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
    hexes: p.hexes,
    step: p.step,
    reason: p.reason,
    role: p.index === carry ? ("carry" as const) : p.index === tank ? ("tank" as const) : null,
  }));
  return {
    side: layout.side,
    units: placed.map(({ piece, hexes, step, role }) => ({ piece, hexes, step, role })),
    steps: stepLines(placed, facts, layout.placements.some((p) => p.reason === "PROTECT_CARRY" && p.sturdy)),
  };
}
