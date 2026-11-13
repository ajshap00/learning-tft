import { toItemView, toUnitView, type Catalog, type ItemView, type UnitView } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { traitRows } from "@/lib/sets/trait-rows";
import { emblemTraits, placeUnits, unitEffects, type BoardView, type LevelGuideRows, type MetaBoardsFile } from "./derive";
import { stepAt, waitingItem, type ExampleBoard, type ExamplePiece, type ExampleStep, type ExampleStepId } from "./example-steps";
import type { NoteStep, StageKey } from "./notes";

export * from "./example-steps";

/**
 * Example boards for teaching, chosen by data from the saved recommended
 * boards. "Strong" means "saved": a picture shows a saved board's units,
 * items and spaces (or a subset of them: ./example-steps `stepAt`), never a
 * board composed here. Pure: the caller passes the saved file, the board
 * views (lib/boards/derive `toBoardViews`), the lookup and the catalogue.
 *
 * A board is a general example (`problems` empty) when:
 * - every unit has a saved space;
 * - the carry holds a full set of items (`itemsPerUnit`) and a tank holds at least `TANK_ITEMS`;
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
function counted(pieces: ExamplePiece[], catalog: Catalog, withEmblems = true): Counted[] {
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

/** A step with its whole trait list, in the board's trait order (lib/sets/trait-rows). */
function stepOf(id: ExampleStepId, pieces: ExamplePiece[], catalog: Catalog): ExampleStep {
  return { id, level: pieces.length, pieces, traits: traitRows(counted(pieces, catalog), catalog.traits, catalog.units, ALL_TRAITS) };
}

const onBoard = (hex: { row: number; col: number } | undefined) => hex !== undefined && hex.row >= 0 && hex.row < ROWS && hex.col >= 0 && hex.col < COLS;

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

      // The final board, as saved.
      const finalPieces: ExamplePiece[] = units.map(({ entry, unit }) => ({
        unit: unit!,
        row: entry.hex?.row ?? -1,
        col: entry.hex?.col ?? -1,
        stars: entry.stars ?? 1,
        items: known(entry.items.map(itemView)),
        savedHex: onBoard(entry.hex),
      }));
      const missing = finalPieces.filter((p) => !p.savedHex);
      if (missing.length > 0) {
        problems.push(`${missing.length} unit(s) have no saved space`);
        // Lay them out as the boards page does, so the step is still drawable.
        const laid = placeUnits(finalPieces.map((p, i) => ({ i, ranged: p.unit.ranged, cost: p.unit.cost, carry: p.unit.id === board.carry })));
        for (const spot of laid) Object.assign(finalPieces[spot.unit.i], { row: spot.row, col: spot.col });
      }
      const spaces = new Set(finalPieces.map((p) => `${p.row}-${p.col}`));
      if (spaces.size !== finalPieces.length) problems.push("two units share a space");

      const carry = finalPieces.find((p) => p.unit.id === board.carry);
      if (!carry) return [];
      if (carry.items.length < itemsPerUnit) problems.push(`the carry holds ${carry.items.length} of ${itemsPerUnit} items`);
      const tank =
        finalPieces
          .filter((p) => p !== carry && !p.unit.ranged && p.items.length >= TANK_ITEMS)
          .sort((a, b) => b.items.length - a.items.length || a.row - b.row)[0] ?? null;
      if (!tank) problems.push(`no melee unit besides the carry holds ${TANK_ITEMS} or more items`);
      const wide = finalPieces.filter((p) => unitEffects(p.unit, catalog.traits).slots > 1);
      if (wide.length > 0) problems.push(`${wide.map((p) => p.unit.name).join(", ")} take(s) more than one team slot`);
      if ((board.guide?.leftOut.length ?? 0) > 0) problems.push(`units of the source's board were left out: ${board.guide!.leftOut.join(", ")}`);
      const notShown = finalPieces.filter((p) => !catalog.units.some((u) => u.id === p.unit.id));
      if (notShown.length > 0) problems.push(`${notShown.map((p) => p.unit.id).join(", ")} is not the catalogue's form of the unit`);
      const withEmblems = traitRows(counted(finalPieces, catalog), catalog.traits, catalog.units, ALL_TRAITS).filter((t) => t.active);
      const without = new Set(traitRows(counted(finalPieces, catalog, false), catalog.traits, catalog.units, ALL_TRAITS).filter((t) => t.active).map((t) => t.id));
      const emblemOnly = withEmblems.filter((t) => !without.has(t.id));
      if (emblemOnly.length > 0) problems.push(`${emblemOnly.map((t) => t.name).join(", ")} is on only because of an emblem`);

      // The guide's early board: saved spaces for units the final board keeps, laid out for the rest.
      const guideEarly = (board.guide?.early ?? []).flatMap((e) => {
        const unit = unitView(e.unit);
        return unit ? [{ entry: e, unit }] : [];
      });
      const holder = guideEarly.find((e) => e.entry.holdsItems) ?? null;
      const laid = placeUnits(guideEarly.map((e) => ({ ...e, ranged: e.unit.ranged, cost: e.unit.cost, carry: e === holder })));
      const taken = new Set<string>();
      const earlyPieces: ExamplePiece[] = [];
      for (const spot of laid) {
        const kept = finalPieces.find((p) => p.unit.id === spot.unit.unit.id);
        if (kept) taken.add(`${kept.row}-${kept.col}`);
      }
      for (const spot of laid) {
        const kept = finalPieces.find((p) => p.unit.id === spot.unit.unit.id);
        const at = kept ? { row: kept.row, col: kept.col } : freeSpace({ row: spot.row, col: spot.col }, taken);
        taken.add(`${at.row}-${at.col}`);
        earlyPieces.push({
          unit: spot.unit.unit,
          ...at,
          stars: 1,
          // Every unit the guide gives items early holds them (the first such unit is the board's holder).
          items: spot.unit.entry.holdsItems ? known((spot.unit.entry.items ?? []).map(itemView)) : [],
          savedHex: Boolean(kept),
        });
      }
      // Keep the guide's order.
      earlyPieces.sort((a, b) => guideEarly.findIndex((e) => e.unit.id === a.unit.id) - guideEarly.findIndex((e) => e.unit.id === b.unit.id));
      if (earlyPieces.length < 2) problems.push("the guide gives no early board");

      const earlyIds = new Set(earlyPieces.map((p) => p.unit.id));
      const joinOrder = finalPieces
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => !earlyIds.has(p.unit.id))
        .sort((a, b) => a.p.unit.cost - b.p.unit.cost || Number(b.p.items.length > 0) - Number(a.p.items.length > 0) || a.i - b.i)
        .map(({ p }) => p.unit.id);

      const base = {
        early: stepOf("early", earlyPieces, catalog),
        final: stepOf("final", finalPieces, catalog),
        holderId: holder?.unit.id ?? null,
        joinOrder,
        odds,
        carryId: carry.unit.id,
        tankId: tank?.unit.id ?? null,
      };
      const midLevel = Math.min(MID_LEVEL, base.final.level - 1);
      const midPieces = stepAt(base, midLevel);
      const reached = levelRound(midLevel, view.tipInput.notes?.stages, levelGuide);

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
          popularity: board.popularity,
          madeUp: false,
          ...base,
          mid: stepOf("mid", midPieces, catalog),
          midLevel,
          midRound: reached ? nextRound(reached) : "3-3",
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
