import { BOARD_COLS } from "@/lib/game/sandbox";
import { baseName } from "@/lib/sets/catalog";
import type { RoleJob } from "@/lib/sets/roles";
import type { BoardPiece } from "./derive";
import { BUILD_STEPS, diveOf, hexesTouch, itemKind, LAYOUT_ROWS, neighborsOf, type BuildStepId, type Hex, type Layout, type Placement, type ReasonCode, type Side } from "./positioning";

/**
 * The guided positioning board's words: one plain line per unit saying why
 * it stands where it does, worded from its reason code (lib/boards/positioning)
 * and the unit's own facts (range, role, items, ability text), plus the three
 * build steps' titles and lines. The words follow the spot the unit really
 * got (its row, whether it really touches the unit it covers), never only
 * the code, since a full row sends a unit one row over. Built on the server
 * (lib/boards/detail) so the browser gets text, not the rules behind it.
 * Nothing is named here: names come from the board's units.
 */

/** What the words read about one unit on the board. */
export type UnitFacts = {
  name: string;
  ranged: boolean;
  job: RoleJob | null;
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
  /** The hexes it stands on: two side by side for a unit that takes two team spaces. */
  hexes: Hex[];
  step: BuildStepId;
  reason: ReasonCode;
  /** Why it stands there, in one line ("Name: main carry, ..."). */
  text: string;
  role: "carry" | "tank" | null;
};

/** A unit's spot in the "If their jumpers go for the unit furthest back" variant. */
export type GuidedSpot = { piece: number; hexes: Hex[]; text: string; moved: boolean };

export type GuidedStep = { id: BuildStepId; title: string; line: string };

export type GuidedLayout = {
  side: Side;
  units: GuidedUnit[];
  /** Null when the variant changes nothing. */
  divers: GuidedSpot[] | null;
  /** What the divers variant changes, in one line; null without a variant. */
  diversLine: string | null;
  steps: GuidedStep[];
};

const ROW_WORD = ["front row", "second row", "third row", "back row"] as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A board piece's facts for the words. */
export function unitFacts(piece: Pick<BoardPiece, "unit" | "items">): UnitFacts {
  const kinds = piece.items.map((i) => itemKind(i.statWords));
  return {
    name: baseName(piece.unit.name),
    ranged: piece.unit.ranged,
    job: piece.unit.role && !piece.unit.role.estimated ? piece.unit.role.job : null,
    ability: piece.unit.ability?.text ?? null,
    damageItems: kinds.filter((k) => k === "offensive" || k === "mixed").length,
    defensiveItems: kinds.filter((k) => k === "defensive" || k === "mixed").length,
  };
}

/** What a reason line reads besides the unit's own facts: the other units' spots in the same layout, and who is carry and main tank. */
export type ReasonContext = {
  facts: (index: number) => UnitFacts;
  placements: readonly Placement[];
  carry: number | null;
  tank: number | null;
  /** The divers variant: a moved unit is worded by why it moved. */
  divers?: boolean;
  moved?: boolean;
};

const touches = (a: Placement, b: Placement | undefined) => Boolean(b && a.hexes.some((h) => b.hexes.some((k) => hexesTouch(h, k))));
const atEdge = (p: Placement) => p.hexes.some((h) => h.col === 0 || h.col === BOARD_COLS - 1);

/** One unit's reason line: "Name: why it stands here". */
export function reasonText(p: Placement, ctx: ReasonContext): string {
  const f = ctx.facts(p.index);
  const row = ROW_WORD[p.row];
  const byIndex = (i: number | null) => (i === null ? undefined : ctx.placements.find((q) => q.index === i));
  const carry = byIndex(ctx.carry);
  const carryName = carry && carry.index !== p.index ? ctx.facts(carry.index).name : null;
  const tank = byIndex(ctx.tank);
  const neighbor = p.neighbor === null ? undefined : ctx.placements.find((q) => q.index !== p.index && q.unitId === p.neighbor);
  const neighborName = neighbor ? ctx.facts(neighbor.index).name : null;
  const line = (why: string) => `${f.name}: ${why}`;

  switch (p.reason) {
    case "FRONT_TANK": {
      const main = ctx.tank === p.index;
      if (p.row !== LAYOUT_ROWS.front) return line(`tank, ${row} because the front row is full, still close enough to take hits early`);
      return line(`${main ? "main tank" : "tank"}, front row so it takes the first hits${main && carryName ? ` before they reach ${carryName}` : ""}`);
    }
    case "FRONT_SOAK":
      return line(`holds ${plural(f.defensiveItems, "defensive item")}, so it stands in the ${row} to soak damage`);
    case "SECOND_FIGHTER": {
      const what = f.job === "fighter" ? "fighter" : "fights up close";
      return p.row === LAYOUT_ROWS.second
        ? line(`${what}, second row right behind the tanks, so it joins the fight without taking the first hits`)
        : line(`${what}, ${row}, as close to the fight as the free spaces allow`);
    }
    case "SECOND_MELEE_CARRY": {
      const behind = tank && touches(p, tank) ? ` behind ${ctx.facts(tank.index).name}` : "";
      // A tank holding damage items is the carry (the Items list marks it "Carry"): say why it is not in front.
      if (f.job === "tank") return line(`a tank holding ${plural(f.damageItems, "damage item")}, so it's the main carry here and starts in the ${row}${behind}, close to the fight without taking the first hits`);
      return line(`main carry with ${plural(f.damageItems, "damage item")}, fights up close, so it starts in the ${row}${behind} instead of taking the first hits`);
    }
    case "CARRY_BACK_SIDE": {
      const cover = ctx.placements.find((q) => q.reason === "PROTECT_CARRY");
      if (ctx.divers && ctx.moved && cover) {
        return line(`main carry, one space in from the corner, so a jumper that goes for the unit furthest back lands on ${ctx.facts(cover.index).name} first`);
      }
      const spot = atEdge(p) ? `${row} in the corner, the hardest spot for enemies to reach` : `${row}, as far from the enemy as it can get`;
      return line(`main carry with ${plural(f.damageItems, "damage item")}, ${spot}`);
    }
    case "PROTECT_CARRY": {
      // Only a tank, a fighter or a unit holding defensive items is called sturdy (lib/boards/positioning `isSturdy`).
      const what = !p.sturdy ? null : f.job === "tank" ? "tank" : f.job === "fighter" ? "fighter" : `holds ${plural(f.defensiveItems, "defensive item")}`;
      if (!carryName) return line(what ? `${what}, ${row}, covering the back line` : `${row}, covering the back line`);
      if (ctx.divers && ctx.moved) return line(`${what ?? "sturdy unit"}, so it takes the back corner and jumpers that go for the unit furthest back hit it instead of ${carryName}`);
      if (!what) return touches(p, carry) ? line(`stands next to ${carryName}, so the carry is never alone`) : line(`stands near ${carryName}, so the carry isn't alone`);
      return touches(p, carry) ? line(`${what}, sturdy enough to stand next to ${carryName} and cover it`) : line(`${what}, sturdy enough to stand near ${carryName} and cover it`);
    }
    case "BACK_RANGED": {
      const what = f.ranged ? "attacks from range" : f.job === "caster" ? "caster" : f.job === "marksman" ? "marksman" : "back-line unit";
      return p.row >= LAYOUT_ROWS.third ? line(`${what}, so it stays in the ${row} behind the front line`) : line(`${what}, ${row} because the back rows are full`);
    }
    case "ASSASSIN_BY_ABILITY": {
      if (ctx.carry === p.index) {
        // An assassin carry is placed by its ability like any assassin, on the carry side.
        const behind = tank && touches(p, tank) ? ` behind ${ctx.facts(tank.index).name}` : "";
        const items = `main carry with ${plural(f.damageItems, "damage item")}`;
        return p.dive === "rush"
          ? line(`${items}, and its ability charges into a group, so it starts in the ${row}${behind}, close to the fight`)
          : line(`${items}, and its ability leaps onto a far or weak enemy, so it starts in the ${row}${behind}, ready to jump`);
      }
      if (p.dive === "rush") return line(`its ability charges into a group, so it starts in the middle of the ${row}, close to the fight`);
      const away = carryName ? `on the side away from ${carryName}` : "on the far side";
      return line(`its ability leaps onto a far or weak enemy, so it starts in the ${row} ${away}, ready to jump`);
    }
    case "SUPPORT_NEAR_CARRY": {
      const text = f.ability ?? "";
      const heals = /\bheal/i.test(text);
      const shields = /\bshield/i.test(text);
      const verb = heals && shields ? "shields and heals" : heals ? "heals" : "shields";
      if (!neighborName) return line(`its ability ${verb} allies, so it stands where it can reach the team`);
      return line(`its ability ${verb} allies, so it stands ${touches(p, neighbor) ? "next to" : "close to"} ${neighborName}`);
    }
    case "POSITION_EFFECT": {
      if (neighborName) {
        return line(`a trait or item it has works best with allies beside it, so it stands ${touches(p, neighbor) ? "next to" : "close to"} ${neighborName}`);
      }
      const taken = new Set(ctx.placements.filter((q) => q.index !== p.index).flatMap((q) => q.hexes.map((h) => `${h.row},${h.col}`)));
      const alone = p.hexes.every((h) => neighborsOf(h).every((n) => !taken.has(`${n.row},${n.col}`)));
      return line(`a trait or item it has works best with no allies beside it, so it stands ${alone ? "apart from the team" : "as far from the others as the board allows"}`);
    }
    case "FILL":
      return line(`no special spot, so it takes a free space in the ${row}`);
  }
}

/** The three build steps' titles and their one-line reasons, worded for this board. `sturdyCover`: the carry's cover is sturdy (lib/boards/positioning `Placement.sturdy`). */
export function stepLines(units: readonly GuidedUnit[], facts: (index: number) => UnitFacts, sturdyCover = false): GuidedStep[] {
  const front = units.filter((u) => u.step === "front");
  const carry = units.find((u) => u.role === "carry");
  const carryName = carry ? facts(carry.piece).name : null;
  const cover = units.find((u) => u.reason === "PROTECT_CARRY");
  const tank = units.find((u) => u.role === "tank");
  const tankFacts = tank ? facts(tank.piece) : null;
  const dive = carry && carry.reason === "ASSASSIN_BY_ABILITY" ? diveOf(facts(carry.piece).ability) : null;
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
    { id: "rest", title: "Fill the rest", line: "Everyone else goes where their job wants them: fighters close behind the tanks, ranged units in the back." },
  ];
}

const sameHexes = (a: Hex[], b: Hex[]) => a.length === b.length && a.every((h, i) => h.row === b[i].row && h.col === b[i].col);

/**
 * A board's guided positioning, from its layout (lib/boards/positioning) and its pieces (in the
 * layout's input order, as lib/boards/derive builds them): every unit in build order with its line,
 * the divers variant with its own lines, and the three steps.
 */
export function guidedLayout(board: { pieces: readonly Pick<BoardPiece, "unit" | "items">[]; layout: Layout }): GuidedLayout {
  const { layout } = board;
  const all = board.pieces.map(unitFacts);
  const facts = (i: number) => all[i];
  const indexOf = (id: string | null) => (id === null ? null : (layout.placements.find((p) => p.unitId === id)?.index ?? null));
  const carry = indexOf(layout.carryId);
  const tank = indexOf(layout.tankId);
  const ctx: ReasonContext = { facts, placements: layout.placements, carry, tank };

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
  const units: GuidedUnit[] = [...ordered, ...rest].map((p) => ({
    piece: p.index,
    hexes: p.hexes,
    step: p.step,
    reason: p.reason,
    text: reasonText(p, ctx),
    role: p.index === carry ? "carry" : p.index === tank ? "tank" : null,
  }));

  const divers = layout.divers
    ? layout.divers.map((p) => {
        const base = layout.placements.find((q) => q.index === p.index)!;
        const moved = !sameHexes(base.hexes, p.hexes);
        return { piece: p.index, hexes: p.hexes, moved, text: reasonText(p, { ...ctx, placements: layout.divers!, divers: true, moved }) };
      })
    : null;

  return {
    side: layout.side,
    units,
    divers,
    diversLine: divers ? "A sturdy unit takes that back corner instead, and your carry moves one space in." : null,
    steps: stepLines(units, facts, layout.placements.some((p) => p.reason === "PROTECT_CARRY" && p.sturdy)),
  };
}
