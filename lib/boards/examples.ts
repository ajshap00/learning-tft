import { toItemView, toUnitView, unitInBuild, type Catalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { traitRows } from "@/lib/sets/trait-rows";
import { boardTank, emblemTraits, unitEffects, type BoardView, type LevelGuideRows, type MetaBoardsFile } from "./derive";
import { boardAt, holdLoneFront, levelAtEndOf, waitingItem, walkStageOf, WALK_STAGES, type ExampleBoard, type ExamplePiece, type ExampleStep, type ExampleStepId, type WalkPlan } from "./example-steps";
import type { NoteStep, StageKey } from "./notes";
import { generateLayout, hexesTouch, layoutUnit, neighborsOf, positionWish } from "./positioning";
import { STAGE_LABELS, clauseFacts, type TipFact } from "./tips";

export * from "./example-steps";

/**
 * Example boards for teaching, chosen by data from the saved recommended
 * boards. "Strong" means "saved": a picture shows a saved board's units
 * and items (or a subset of them, in the order of the board's own stage
 * walk on the /boards card: ./example-steps `boardAt`), never a board
 * composed here. Units stand where our positioning rules put them
 * (./positioning, the same spaces the /boards card draws). Pure: the caller
 * passes the saved file, the board views (lib/boards/derive `toBoardViews`),
 * the lookup and the catalogue.
 *
 * A board is a general example (`problems` empty) when:
 * - the carry holds a full set of items (`itemsPerUnit`) and the tank (lib/boards/derive `boardTank`, as /boards names it) at least `TANK_ITEMS`;
 * - the /boards card has a stage walk (Stages 1-2 to Stage 5 and later) that adds every final unit;
 * - no unit takes more than one team slot;
 * - no trait is switched on only by an emblem;
 * - no unit of the source's board was left out (summons the catalogue does not know);
 * - every unit is the form the catalogue (and so the practice round's shop) uses.
 * Pictures ask for more with a need (`pickExample`), and get the first
 * general board in popularity order that meets it.
 */

/** Items a unit must hold to count as the board's tank. */
export const TANK_ITEMS = 2;
/** The level the mid step stands for: the usual level in stage 3 (data/levelling.json). */
export const MID_LEVEL = 6;
/** "Stage 3" in the walk's stage blocks (./example-steps `WALK_STAGES`). */
const STAGE_THREE = 1;
const COLS = 7;
const ROWS = 4;

const STAGE_KEYS: StageKey[] = ["1-2", "3", "4", "5+"];

/** "3-2" as a sortable number. */
const roundValue = (round: string) => {
  const [s, r] = round.split("-").map(Number);
  return s * 100 + r;
};

/** The round after `round` ("3-2" -> "3-3"). */
export function nextRound(round: string): string {
  const [s, r] = round.split("-").map(Number);
  return `${s}-${r + 1}`;
}

/**
 * When the board reaches `level`: the board's own stage plan (hand-entered
 * notes, or the plan built from the usual timings) when it says, else the
 * level guide's earliest "mixed" round. Null when neither says.
 */
export function levelRound(level: number, notes: Record<StageKey, NoteStep[]> | undefined, guide: LevelGuideRows | undefined): string | null {
  const own = STAGE_KEYS.flatMap((k) => notes?.[k] ?? []).find((s): s is Extract<NoteStep, { do: "level" }> => s.do === "level" && s.to === level && !!s.at);
  if (own?.at) return own.at;
  const row = guide?.find((r) => r.level === level);
  const first = row?.mixed.split(/\s+or\s+/).map((x) => x.trim()).sort((a, b) => roundValue(a) - roundValue(b))[0];
  return first ?? null;
}

type Counted = UnitView & { traits: UnitView["traits"] };

/** Units with the traits they really count for: emblem traits and a unit's own trait bonus (as lib/boards/derive counts them). */
function counted(pieces: readonly Pick<ExamplePiece, "unit" | "items">[], catalog: Catalog, withEmblems = true): Counted[] {
  return pieces.map(({ unit, items }) => {
    const effects = unitEffects(unit, catalog.traits);
    const gained = withEmblems ? emblemTraits(unit, items, catalog.traits).gained : [];
    const extra = Object.entries(effects.bonus).flatMap(([id, n]) => {
      const ref = unit.traits.find((t) => t.id === id) ?? catalog.traits.find((t) => t.id === id);
      return ref ? Array.from({ length: n }, () => ({ id: ref.id, name: ref.name, iconUrl: ref.iconUrl })) : [];
    });
    return { ...unit, traits: [...unit.traits, ...gained, ...extra] };
  });
}

/** Every trait a step's units carry (pictures cut the list to what they show). */
const ALL_TRAITS = 99;

/** The whole trait list for these units, counting emblems they hold, in the board's trait order (lib/sets/trait-rows). */
export function exampleTraits(pieces: readonly Pick<ExamplePiece, "unit" | "items">[], catalog: Catalog): ExampleStep["traits"] {
  return traitRows(counted(pieces, catalog), catalog.traits, catalog.units, ALL_TRAITS);
}

/** A step with its whole trait list, in the board's trait order (lib/sets/trait-rows). */
function stepOf(id: ExampleStepId, pieces: ExamplePiece[], catalog: Catalog): ExampleStep {
  return { id, level: pieces.length, pieces, traits: exampleTraits(pieces, catalog) };
}

/** The nearest free space to `want` in its row, then in the rows beside it. */
function freeSpace(want: { row: number; col: number }, taken: Set<string>): { row: number; col: number } {
  const rows = [want.row, want.row + (want.row < 2 ? 1 : -1), want.row + (want.row < 2 ? -1 : 1)].filter((r) => r >= 0 && r < ROWS);
  for (const row of rows) {
    for (let d = 0; d < COLS; d++) {
      for (const col of [want.col + d, want.col - d]) {
        if (col >= 0 && col < COLS && !taken.has(`${row}-${col}`)) return { row, col };
      }
    }
  }
  return want;
}

// In the walk's order (Object.values would put the "3" and "4" keys first).
const STAGE_INDEX = new Map<string, number>(WALK_STAGES.map((k, i) => [STAGE_LABELS[k], i]));
const WALK_KEY_INDEX = new Map<string, number>(WALK_STAGES.map((k, i) => [k, i]));
/** Sentences that name a unit without adding it: who holds items until the carry comes, swaps and backups, a fallback, "shops offer more ... like", room for an extra unit. */
const HINTS = new Set<TipFact["kind"]>(["holds", "swap", "backup", "fallback"]);

/**
 * The stage walk the /boards card prints for a board (`BoardView.steps`,
 * hand-entered notes or the plan built from the usual timings), as plain
 * data: which units each stage adds (and at which stated level), which it
 * swaps out, the star goals it rolls or buys for, and the levels it reaches.
 * Null when the card has no stage plan (Plan, Early, Middle, Late).
 */
export function walkPlan(view: Pick<BoardView, "steps">): WalkPlan | null {
  const walk: WalkPlan = { arrivals: [], leaves: [], targets: [], levels: [] };
  let staged = false;
  const present = new Set<string>();
  for (const step of view.steps) {
    const stage = STAGE_INDEX.get(step.label);
    if (stage === undefined) continue;
    staged = true;
    for (const facts of step.sentences.flatMap(clauseFacts)) {
      for (const f of facts) {
        if (f.kind === "timing") walk.levels.push({ level: f.level, stage: WALK_KEY_INDEX.get(f.stage) ?? stage, ...(f.round ? { round: f.round } : {}) });
        if (f.kind === "room") walk.levels.push({ level: f.level, stage });
      }
      const leaving = facts.flatMap((f) => (f.kind === "leaves" ? f.ids : []));
      walk.leaves.push(...leaving.map((id) => ({ id, stage })));
      for (const id of leaving) present.delete(id);
      const hint = facts.some((f) => HINTS.has(f.kind) || (f.kind === "goal" && f.shops) || (f.kind === "level" && f.is === "extra"));
      if (hint) continue;
      const level = Math.max(0, ...facts.flatMap((f) => (f.kind === "timing" || f.kind === "room" || f.kind === "roll" ? [f.level] : [])));
      for (const f of facts) {
        if (f.kind === "unit" && !leaving.includes(f.id) && !present.has(f.id)) {
          walk.arrivals.push({ id: f.id, stage, level });
          present.add(f.id);
        }
        if (f.kind === "target") walk.targets.push({ id: f.id, stars: f.stars, stage });
      }
    }
  }
  return staged ? walk : null;
}

export type ExampleInputs = {
  file: MetaBoardsFile;
  /** The page's views of the same boards (lib/boards/derive `toBoardViews`): names and stage plans. */
  views: BoardView[];
  lookup: SetLookup;
  catalog: Catalog;
  itemsPerUnit: number;
  levelGuide?: LevelGuideRows;
};

/** Every saved board whose units resolve, as an example board, most popular first, each with its `problems`. */
export function toExampleBoards({ file, views, lookup, catalog, itemsPerUnit, levelGuide }: ExampleInputs): ExampleBoard[] {
  const odds = lookup.shopOdds();
  const unitView = (id: string): UnitView | null => {
    const shown = catalog.units.find((u) => u.id === id);
    if (shown) return shown;
    const set = lookup.unit(id);
    return set ? toUnitView(set, lookup) : null;
  };
  const itemView = (id: string): ItemView | null => {
    const item = lookup.item(id);
    return item ? toItemView(item, lookup) : null;
  };
  const known = <T,>(list: (T | null)[]) => list.filter((x): x is T => x !== null);

  return [...file.boards]
    .sort((a, b) => a.popularity - b.popularity)
    .flatMap((board): ExampleBoard[] => {
      const view = views.find((v) => v.id === board.id);
      const units = board.units.map((u) => ({ entry: u, unit: unitView(u.unit) }));
      if (!view || units.some((u) => !u.unit)) return [];
      const problems: string[] = [];

      // The final board: its saved units, on the spaces the /boards card draws (our positioning rules, in the board's unit order).
      const finalPieces: ExamplePiece[] = units.map(({ entry, unit }, i) => {
        const items = known(entry.items.map(itemView));
        // A unit whose ability works differently by build is the build its items decide (lib/sets/builds), as on /boards.
        return { unit: unitInBuild(unit!, items), row: view.pieces[i].row, col: view.pieces[i].col, stars: entry.stars ?? 1, items };
      });
      const spaces = new Set(finalPieces.map((p) => `${p.row}-${p.col}`));
      if (spaces.size !== finalPieces.length) problems.push("two units share a space");

      const carry = finalPieces.find((p) => p.unit.id === board.carry);
      if (!carry) return [];
      if (carry.items.length < itemsPerUnit) problems.push(`the carry holds ${carry.items.length} of ${itemsPerUnit} items`);
      // The tank /boards names; it must hold TANK_ITEMS or more to count as a tank for teaching.
      const named = boardTank(finalPieces, carry, (p) => p.unit);
      const tank = named && named.items.length >= TANK_ITEMS ? named : null;
      if (!named) problems.push("the /boards card names no tank");
      else if (!tank) problems.push(`the tank (${named.unit.name}) holds ${named.items.length} of ${TANK_ITEMS} items`);
      const wide = finalPieces.filter((p) => unitEffects(p.unit, catalog.traits).slots > 1);
      if (wide.length > 0) problems.push(`${wide.map((p) => p.unit.name).join(", ")} take(s) more than one team slot`);
      if ((board.guide?.leftOut.length ?? 0) > 0) problems.push(`units of the source's board were left out: ${board.guide!.leftOut.join(", ")}`);
      const notShown = finalPieces.filter((p) => !catalog.units.some((u) => u.id === p.unit.id));
      if (notShown.length > 0) problems.push(`${notShown.map((p) => p.unit.id).join(", ")} is not the catalogue's form of the unit`);
      const withEmblems = traitRows(counted(finalPieces, catalog), catalog.traits, catalog.units, ALL_TRAITS).filter((t) => t.active);
      const without = new Set(traitRows(counted(finalPieces, catalog, false), catalog.traits, catalog.units, ALL_TRAITS).filter((t) => t.active).map((t) => t.id));
      const emblemOnly = withEmblems.filter((t) => !without.has(t.id));
      if (emblemOnly.length > 0) problems.push(`${emblemOnly.map((t) => t.name).join(", ")} is on only because of an emblem`);

      // The guide's early board: units the final board keeps on their final spaces, the rest placed by the same
      // rules (the item holder as the carry), each kept clear of every final space: the walk can keep them while final units arrive.
      const guideEarly = (board.guide?.early ?? []).flatMap((e) => {
        // A unit the final board keeps plays the same build as there (lib/sets/builds), even before it holds the items.
        const unit = finalPieces.find((p) => p.unit.id === e.unit)?.unit ?? unitView(e.unit);
        return unit ? [{ entry: e, unit, items: e.holdsItems ? known((e.items ?? []).map(itemView)) : [] }] : [];
      });
      const holder = guideEarly.find((e) => e.entry.holdsItems) ?? null;
      const laid = generateLayout(
        guideEarly.map((e) => layoutUnit(e.unit, e.items, catalog.traits, { slots: unitEffects(e.unit, catalog.traits).slots })),
        { carryId: holder?.unit.id ?? null },
      );
      const taken = new Set<string>(finalPieces.map((p) => `${p.row}-${p.col}`));
      // A lone front (one unit alone in the final front row): early-only units keep off the anchor's neighbors too.
      const finalFront = finalPieces.filter((p) => p.row === 0);
      if (finalFront.length === 1) for (const n of neighborsOf(finalFront[0])) taken.add(`${n.row}-${n.col}`);
      // Kept units first, so an early-only unit never takes a space a kept unit stands on.
      const earlyPieces: ExamplePiece[] = guideEarly.map((e) => {
        const kept = finalPieces.find((p) => p.unit.id === e.unit.id);
        // Every unit the guide gives items early holds them (the first such unit is the board's holder).
        return { unit: e.unit, row: kept?.row ?? -1, col: kept?.col ?? -1, stars: 1, items: e.items };
      });
      for (const spot of laid.placements) {
        const piece = earlyPieces[spot.index];
        if (piece.row >= 0) continue;
        const at = freeSpace({ row: spot.row, col: spot.col }, taken);
        taken.add(`${at.row}-${at.col}`);
        Object.assign(piece, at);
      }
      // A kept unit whose trait or item rewards adjacent allies, left alone on the early board (its final neighbors have
      // not arrived): an early-only unit moves next to it, on a space no final unit needs.
      for (const p of earlyPieces) {
        const together = positionWish(layoutUnit(p.unit, p.items, catalog.traits)) === "together";
        if (!together || earlyPieces.some((q) => q !== p && hexesTouch(p, q))) continue;
        const mover = earlyPieces.find((q) => q !== p && !finalPieces.some((f) => f.unit.id === q.unit.id));
        const spot = mover ? neighborsOf(p).sort((a, b) => Number(a.row === 0) - Number(b.row === 0) || a.row - b.row).find((h) => !taken.has(`${h.row}-${h.col}`)) : undefined;
        if (!mover || !spot) continue;
        taken.delete(`${mover.row}-${mover.col}`);
        taken.add(`${spot.row}-${spot.col}`);
        Object.assign(mover, spot);
      }
      // A lone front stays held on the early board too: the nearest tank steps onto the anchor's spot until the anchor arrives.
      const heldEarly = holdLoneFront(earlyPieces, finalPieces);
      earlyPieces.splice(0, earlyPieces.length, ...heldEarly);
      if (earlyPieces.length < 2) problems.push("the guide gives no early board");

      const walk = walkPlan(view);
      if (!walk) problems.push("the /boards card has no stage walk");
      const unadded = walk ? finalPieces.filter((p) => !walk.arrivals.some((a) => a.id === p.unit.id)) : [];
      if (unadded.length > 0) problems.push(`the stage walk never adds ${unadded.map((p) => p.unit.name).join(", ")}`);

      const base = {
        early: stepOf("early", earlyPieces, catalog),
        final: stepOf("final", finalPieces, catalog),
        holderId: holder?.unit.id ?? null,
        walk,
        odds,
        carryId: carry.unit.id,
        tankId: tank?.unit.id ?? named?.unit.id ?? null,
      };
      const midLevel = Math.min(MID_LEVEL, base.final.level - 1);
      const reached = levelRound(midLevel, view.tipInput.notes?.stages, levelGuide);
      const midRound = reached ? nextRound(reached) : "3-3";
      const midPieces = boardAt(base, walkStageOf(midRound), midLevel);
      // The transition: the end of the (last) stage where the walk swaps early units out, its swaps done.
      const transitionStage = walk && walk.leaves.length > 0 ? Math.max(...walk.leaves.map((l) => l.stage)) : STAGE_THREE;
      const transitionLevel = walk ? Math.min(levelAtEndOf(walk, transitionStage), base.final.level) : midLevel;
      const transitionPieces = boardAt(base, transitionStage, transitionLevel, { settled: true });

      // Item bench at the mid step: the parts of the carry's waiting item, and one part of the tank's second item.
      const part = (id: string) => {
        const item = lookup.item(id);
        return item?.isComponent ? toItemView(item, lookup) : null;
      };
      const midParts: ItemView[] = [];
      if (midPieces.some((p) => p.unit.id === carry.unit.id)) {
        const waiting = waitingItem(carry.items);
        if (waiting?.recipe) midParts.push(...known(waiting.recipe.map((r) => part(r.id))));
      }
      const tankSecond = tank && midPieces.some((p) => p.unit.id === tank.unit.id) ? tank.items[1] : undefined;
      if (tankSecond?.recipe) midParts.push(...known([part(tankSecond.recipe[0].id)]));

      return [
        {
          id: board.id,
          name: view.name,
          madeUp: false,
          ...base,
          mid: { ...stepOf("mid", midPieces, catalog), level: midLevel },
          transition: { ...stepOf("transition", transitionPieces, catalog), level: transitionLevel },
          transitionStage,
          midLevel,
          midRound,
          midParts,
          problems,
        },
      ];
    });
}

/** A picture's need: one plain sentence for the test's message, and the check. */
export type ExampleNeed = { says: string; test: (board: ExampleBoard) => boolean };

/**
 * The example board for a picture: the first general board (most popular
 * first) that meets the need, or null. Made-up boards are only ever passed
 * in for a set with no saved boards, and are then used as they are.
 */
export function pickExample(boards: readonly ExampleBoard[], need?: ExampleNeed): ExampleBoard | null {
  const madeUp = boards.find((b) => b.madeUp);
  if (madeUp) return madeUp;
  return boards.find((b) => b.problems.length === 0 && (!need || need.test(b))) ?? null;
}
