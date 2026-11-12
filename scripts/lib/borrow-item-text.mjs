/**
 * A set's own copy of an item often carries no description in the game files,
 * while the standard item of the same name does. This finds that standard
 * item's text, but only when it is safely the same item:
 *  - a finished item: same display name AND same recipe (the two parts
 *    compared by display name, in any order);
 *  - an item part: same display name, and the standard one is also a part.
 * Names are compared ignoring letter case ("Tear Of The Goddess" is the
 * standard "Tear of the Goddess"). When the matching standard items disagree
 * on the text, the one whose ID ends the same way wins (a set's
 * "DA_Component_BFSword" takes "TFT_Item_BFSword" over "TFT_Item_FreeBFSword");
 * otherwise nothing is borrowed.
 *
 * Items are plain objects: { id, name, parts: [nameA, nameB] | null, text }.
 * `parts` is null for an item part. `text` is the cleaned description or null.
 */

function sameParts(a, b) {
  if (!a || !b || a.length !== 2 || b.length !== 2) return false;
  const [x, y] = [...a].sort();
  const [p, q] = [...b].sort();
  return x === p && y === q;
}

/**
 * @param {{ id: string, name: string, parts: string[] | null }} target
 * @param {{ id: string, name: string, parts: string[] | null, text: string | null }[]} standards
 * @returns {{ text: string, textFrom: string } | null}
 */
export function borrowItemText(target, standards) {
  const name = String(target?.name ?? "").trim().toLowerCase();
  if (!name) return null;
  const matches = standards.filter((s) => {
    if (!s || s.id === target.id || !s.text) return false;
    if (String(s.name ?? "").trim().toLowerCase() !== name) return false;
    if (target.parts) return sameParts(target.parts, s.parts);
    return !s.parts || s.parts.length === 0;
  });
  if (matches.length === 0) return null;
  if (new Set(matches.map((m) => m.text)).size > 1) {
    const tail = (id) => String(id ?? "").split("_").pop();
    const same = matches.filter((m) => tail(m.id) === tail(target.id));
    if (same.length !== 1) return null;
    return { text: same[0].text, textFrom: same[0].id };
  }
  return { text: matches[0].text, textFrom: matches[0].id };
}
