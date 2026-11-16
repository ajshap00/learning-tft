/**
 * Build profiles: units whose ability works differently depending on what they
 * are built with. Some abilities have one line per build, each marked in the
 * tooltip with a stat icon (attack damage or ability power), and the line the
 * tooltip shows bright is the unit's default. Our plain ability text drops
 * those icons, so this reads them from the fact site's raw tooltip (MetaTFT's
 * public set lookup, the same entry the fetch script already reads for roles
 * and numbers) and pairs each marked line with our own plain line, in order.
 *
 * A build line that says the unit transforms into a melee or ranged unit of a
 * job ("Transform into a Melee ... Assassin") changes how far it attacks and
 * its job for that build. A build line that does not say so keeps the unit's
 * own range and role. Only what the text and numbers say is kept: no build is
 * guessed. Pure: no network, no files.
 */

/** A tooltip line that starts a build: "Adaptor <stat icon>:" style (any word, then a stat icon, then a colon). */
const BUILD_LINE = /^\s*<(Bright|dim)>\s*([A-Za-z']+(?: [A-Za-z']+)*?)\s*(?:<\/>)?\s*<TFTAttribute[^>]*icon="\s*icon\.(AD|AP)\s*"[^>]*\/?>(?:<\/>)?\s*(?:<(?:Bright|dim)>)?\s*:/i;
/** Our plain line for a build: "Adaptor: ..." (a word, a colon, the text). */
const PLAIN_BUILD_LINE = /^([A-Za-z' ]+):\s*(.+)$/;
/** "Transform into a Melee cougar Assassin" -> melee, assassin. */
const TRANSFORM = /\btransform(?:s)? into an? (melee|ranged)\b[^.]*?\b(tank|fighter|marksman|caster|assassin|specialist)\b/i;
const JOB_WORD = { tank: "Tank", fighter: "Fighter", marksman: "Marksman", caster: "Caster", assassin: "Assassin", specialist: "Specialist" };

/** The ranged unit's range when a build only says "ranged": the unit's own range when it is ranged, else the extra range its numbers give. */
function rangedRange(own, extra) {
  if (Number.isFinite(own) && own >= 2) return own;
  return Number.isFinite(extra) && extra >= 2 ? extra : null;
}

/** The first value of a curve row ([[level, value], ...]), or null. */
function curveFirst(rows) {
  return Array.isArray(rows) && Array.isArray(rows[0]) && Number.isFinite(rows[0][1]) ? rows[0][1] : null;
}

/**
 * Build profiles for one unit, or null when its ability has no build lines.
 * `siteUnit`: the fact site's unit entry (raw tooltip in `ability.desc`, numbers in `curveTable`).
 * `own`: our unit's saved fields ({ range, role, ability: { text } }).
 * Result: { default: "AD" | "AP", AD: { text, range, role }, AP: { ... } } with `range`/`role` null where the
 * data gives no value for that build (the unit's own then applies).
 */
export function unitBuilds(siteUnit, own) {
  const desc = typeof siteUnit?.ability?.desc === "string" ? siteUnit.ability.desc : "";
  const marked = desc
    .split(/\r?\n/)
    .map((line) => BUILD_LINE.exec(line))
    .filter(Boolean)
    .map((m) => ({ bright: m[1].toLowerCase() === "bright", word: m[2].trim().toLowerCase(), kind: m[3].toUpperCase() }));
  const plain = String(own?.ability?.text ?? "")
    .split("\n")
    .map((line) => PLAIN_BUILD_LINE.exec(line))
    .filter((m) => m && marked.some((b) => b.word === m[1].trim().toLowerCase()))
    .map((m) => m[2].trim());
  const kinds = new Set(marked.map((m) => m.kind));
  // Exactly one line per build, both builds, and our text has the same number of build lines to pair with.
  if (marked.length !== 2 || kinds.size !== 2 || plain.length !== marked.length) return null;
  const bright = marked.filter((m) => m.bright);
  const fallback = bright.length === 1 ? bright[0].kind : marked[0].kind;
  const extra = curveFirst(siteUnit?.curveTable?.AdditionalAttackRange);
  const out = { default: fallback };
  marked.forEach((m, i) => {
    const text = plain[i];
    const t = TRANSFORM.exec(text);
    if (t) {
      const melee = t[1].toLowerCase() === "melee";
      out[m.kind] = { text, range: melee ? 1 : rangedRange(own?.range, extra), role: `${m.kind}${JOB_WORD[t[2].toLowerCase()]}` };
      return;
    }
    out[m.kind] = { text, range: null, role: null };
  });
  // When one build turns the unit melee and the unit's saved range is melee too, the other build is the ranged one only if
  // its role is a ranged job; its range is then the extra range the numbers give (the lower reading: the files do not say
  // whether it adds to the saved range).
  for (const kind of ["AD", "AP"]) {
    const b = out[kind];
    const other = out[kind === "AD" ? "AP" : "AD"];
    if (b.range === null && other.range === 1 && (own?.range ?? 1) < 2 && /Marksman|Caster/.test(String(own?.role ?? ""))) b.range = rangedRange(own?.range, extra);
  }
  return out;
}
