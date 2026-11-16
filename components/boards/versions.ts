import type { BoardView } from "@/lib/boards";
import { listWords } from "@/lib/format";
import { baseName } from "@/lib/sets/catalog";

type Version = Pick<BoardView, "pieces" | "traits">;

const names = (v: Version) => [...new Set(v.pieces.map((p) => baseName(p.unit.name)))];
function unitChanges(main: Version, version: Version) {
  const before = names(main);
  const after = names(version);
  return { added: after.filter((n) => !before.includes(n)), removed: before.filter((n) => !after.includes(n)) };
}

/** A version's change in a few words, for the list under Main's tab: the swap by name when it is small ("Rengar for Kobuko"), else counts ("5 units out, 6 in"). */
export function versionShort(main: Version, version: Version): string {
  const { added, removed } = unitChanges(main, version);
  if (added.length <= 2 && removed.length <= 2) {
    if (added.length && removed.length) return `${listWords(added)} for ${listWords(removed)}`;
    if (added.length) return `adds ${listWords(added)}`;
    if (removed.length) return `leaves out ${listWords(removed)}`;
    return "same units, different items or places";
  }
  return `${removed.length} units out, ${added.length} in`;
}

/**
 * What a version of a board changes from its main board, in one line for the
 * panel's version tabs (audit B-15): the units it swaps and the traits that
 * switch on or off. "Swaps Sett and Krug for Rakan and Yunara. Switches on
 * Blossom; Brawler goes off." Pure.
 */
export function versionChange(main: Version, version: Version): string {
  const { added, removed } = unitChanges(main, version);
  const on = (v: Version) => v.traits.filter((t) => t.active).map((t) => t.name);
  const traitsOn = on(version).filter((t) => !on(main).includes(t));
  const traitsOff = on(main).filter((t) => !on(version).includes(t));

  const units =
    added.length && removed.length
      ? `Swaps ${listWords(removed)} for ${listWords(added)}.`
      : added.length
        ? `Adds ${listWords(added)}.`
        : removed.length
          ? `Leaves out ${listWords(removed)}.`
          : "Same units, different items or places.";
  const traits = [traitsOn.length ? `Switches on ${listWords(traitsOn)}` : "", traitsOff.length ? `${listWords(traitsOff)} ${traitsOff.length === 1 ? "goes" : "go"} off` : ""].filter(Boolean);
  return traits.length ? `${units} ${traits.join("; ")}.` : units;
}

/**
 * A version's tab label, matching the name its panel shows: the version's own name without the words it shares
 * at the end with its main board's (the carry), so "Blossom Master Yi" on "Adaptor Master Yi" reads "Blossom".
 * Falls back to `fallback` when the names share no ending or nothing is left. Pure.
 */
export function versionLabel(mainName: string, versionName: string, fallback: string): string {
  const main = mainName.split(" ");
  const own = versionName.split(" ");
  let shared = 0;
  while (shared < Math.min(main.length, own.length) && main[main.length - 1 - shared] === own[own.length - 1 - shared]) shared++;
  const label = shared > 0 ? own.slice(0, own.length - shared).join(" ") : "";
  const text = label || fallback;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
