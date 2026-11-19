/**
 * A set's own copy of an item often carries no description in the game files,
 * while the standard item of the same name does. This finds that standard
 * item's text, but only when it is safely the same item:
 *  - a finished item: same display name AND same recipe (the two parts
 *    compared by display name, in any order);
 *  - an item part: same display name, and the standard one is also a part.
 * Names are compared ignoring letter case and apostrophes ("Tear Of The
 * Goddess" is the standard "Tear of the Goddess", "Tacticians Crown" the
 * standard "Tactician's Crown"). When the matching standard items disagree on
 * the text, the one whose ID ends the same way wins, the most trailing parts
 * of the ID counted (a set's "DA_Component_BFSword" takes "TFT_Item_BFSword"
 * over "TFT_Item_FreeBFSword", "DA_Artifact_ZhonyasParadox" takes
 * "TFT_Item_Artifact_ZhonyasParadox" over "TFT4_Item_OrnnZhonyasParadox");
 * otherwise nothing is borrowed.
 *
 * Items are plain objects: { id, name, parts: [nameA, nameB] | null, text }.
 * `parts` is null for an item part. `text` is the cleaned description or null.
 */

/** A name compared ignoring letter case, apostrophes and spaces around it. */
export const plainName = (name) => String(name ?? "").trim().toLowerCase().replace(/['’]/g, "");

function sameParts(a, b) {
  if (!a || !b || a.length !== 2 || b.length !== 2) return false;
  const [x, y] = a.map(plainName).sort();
  const [p, q] = b.map(plainName).sort();
  return x === p && y === q;
}

/** How many "_" parts at the end of two IDs are the same. */
function sharedTail(a, b) {
  const x = String(a ?? "").split("_").reverse();
  const y = String(b ?? "").split("_").reverse();
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n;
}

/**
 * @param {{ id: string, name: string, parts: string[] | null }} target
 * @param {{ id: string, name: string, parts: string[] | null, text: string | null }[]} standards
 * @returns {{ text: string, textFrom: string } | null}
 */
export function borrowItemText(target, standards) {
  const name = plainName(target?.name);
  if (!name) return null;
  const matches = standards.filter((s) => {
    if (!s || s.id === target.id || !s.text) return false;
    if (plainName(s.name) !== name) return false;
    if (target.parts) return sameParts(target.parts, s.parts);
    return !s.parts || s.parts.length === 0;
  });
  if (matches.length === 0) return null;
  if (new Set(matches.map((m) => m.text)).size > 1) {
    const best = Math.max(...matches.map((m) => sharedTail(m.id, target.id)));
    const same = matches.filter((m) => sharedTail(m.id, target.id) === best);
    if (best === 0 || new Set(same.map((m) => m.text)).size !== 1) return null;
    return { text: same[0].text, textFrom: same[0].id };
  }
  return { text: matches[0].text, textFrom: matches[0].id };
}

/**
 * The standard item's spelling of a name when it is the same name written
 * differently, apart from letter case ("Tacticians Crown" is the standard
 * "Tactician's Crown"); null when no standard item has that name, the
 * standard spellings disagree, or only letter case differs.
 *
 * @param {string} name
 * @param {{ name: string }[]} standards
 */
export function standardSpelling(name, standards) {
  const wanted = plainName(name);
  if (!wanted) return null;
  const spellings = new Set(standards.filter((s) => plainName(s.name) === wanted).map((s) => String(s.name).trim()));
  if (spellings.size !== 1) return null;
  const [spelling] = spellings;
  // Letter case alone is left to the app's title tidying (lib/sets/lookup tidyName).
  return spelling.toLowerCase() !== String(name).trim().toLowerCase() ? spelling : null;
}
