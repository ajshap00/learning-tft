/**
 * Turns the game's own description templates (from CommunityDragon) into
 * plain sentences. The templates carry markup (<row>, <br>, %i:icon%) and
 * @Placeholders@. Trait numbers can be filled in: their values sit beside the
 * text, keyed by name or by a hash of the name. Numbers the file lacks are
 * written around ("for a short time") instead of leaving gaps. Ability numbers
 * per star level are read by ability-numbers.mjs, which shares these rules.
 */

/** The game hashes variable names with 32-bit FNV-1a over the lower-cased name. */
export function fnv1a(name) {
  let hash = 0x811c9dc5;
  for (const byte of Buffer.from(name.toLowerCase(), "utf8")) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `{${hash.toString(16).padStart(8, "0")}}`;
}

/** Looks a placeholder up by name, any letter case, or by its hash. */
export function variableValue(variables, name) {
  if (!variables) return undefined;
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(variables)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return variables[fnv1a(name)];
}

function formatNumber(value) {
  return String(Math.round(value * 100) / 100);
}

/** Stands in for a number the files do not give, until GAP_RULES write around it. */
export const GAP = "\u0000";

/** Words that read naturally where a number is missing. */
export const GAP_RULES = [
  // "@A@ + @B@ missing Health" is one amount; "damage + @B@ for each attack" adds more.
  [new RegExp(`${GAP}%?\\s*\\+\\s*${GAP}`, "g"), GAP],
  // "Gain +@X@ Attack Range" -> "Gain Attack Range"; "plus @X@ is dealt" -> "is dealt".
  [new RegExp(`\\+\\s*${GAP}%?\\s+(?=[A-Z])`, "g"), ""],
  [new RegExp(`\\s+plus ${GAP}%?(?=\\s)`, "gi"), ""],
  [new RegExp(`\\+\\s*${GAP}%?`, "g"), "plus more"],
  [new RegExp(`${GAP} effects\\b`, "g"), "these effects"],
  [new RegExp(`\\bevery ${GAP} (\\w+?)s\\b`, "gi"), "every few $1s"],
  [new RegExp(`\\bafter ${GAP}%? seconds? of combat`, "gi"), "after a short time in combat"],
  // "(minimum @X@.)" goes, but a full stop inside it stays.
  [new RegExp(`\\s*\\(minimum ${GAP}%?(\\.?)\\)`, "gi"), "$1"],
  // A bracket that is only a counter, such as "(Forge Power: @Stack@ / @Max@)".
  [new RegExp(`\\s*\\([^()\\n]*${GAP}[^()\\n]*\\)`, "g"), ""],
  // A line that is only a label and a counter, such as "Current bonus: @Stack@".
  [new RegExp(`(^|\\n)[^\\n:]*:\\s*${GAP}%?[ \\t]*(?=\\n|$)`, "g"), "$1"],
  [new RegExp(`\\bevery ${GAP}(?:st|nd|rd|th) (\\w)`, "gi"), (_m, next) => `every so often ${/[aeiou]/i.test(next) ? "an" : "a"} ${next}`],
  [new RegExp(`\\bat ${GAP}%? (?:max )?Health`, "gi"), "at a Health threshold"],
  [new RegExp(`\\bbelow ${GAP}%? (?:max )?Health`, "gi"), "below a Health threshold"],
  [new RegExp(`\\bfor ${GAP}%? seconds?`, "gi"), "for a short time"],
  [new RegExp(`\\bover ${GAP}%? seconds?`, "gi"), "over a short time"],
  [new RegExp(`\\bafter ${GAP}%? seconds?`, "gi"), "after a short delay"],
  [new RegExp(`\\bevery ${GAP}%? seconds?`, "gi"), "every few seconds"],
  [new RegExp(`\\bwithin ${GAP}%? seconds?`, "gi"), "within a short time"],
  [new RegExp(`\\bwithin (?:a )?${GAP}%? hex(?:es)?(?: radius)?`, "gi"), "nearby"],
  [new RegExp(`\\bin a ${GAP}%?[- ]hex(?: radius)?`, "gi"), "nearby"],
  // "spawn a @Size@ Hex zone" -> "spawn a zone"
  [new RegExp(`\\ba ${GAP}%?[- ]hex(?:es)?\\b`, "gi"), "a"],
  [new RegExp(`${GAP}%? seconds?`, "gi"), "a few seconds"],
  [new RegExp(`${GAP}%? hex(?:es)?`, "gi"), "a few hexes"],
  [new RegExp(`${GAP}%? times`, "gi"), "several times"],
  [new RegExp(`\\bthe next ${GAP}%? `, "gi"), "the next few "],
  // A number that ended a phrase takes its lead-in word with it: "reduce it by ." -> "reduce it."
  [
    new RegExp(`\\s+(?:to up to|up to|by|to|of|for)\\s+${GAP}%?(?=\\s*(?:[.,;]|based\\b|before\\b|$))`, "gi"),
    "",
  ],
  // "reduced by @X@ for each enemy" -> "reduced for each enemy"
  [new RegExp(`\\s+(?:by|to|up to)\\s+${GAP}%?(?=\\s+(?:for|per|at|if|when|whenever)\\b)`, "gi"), ""],
  // "healing for @X@ of the damage" -> "healing for some of the damage"
  [new RegExp(`${GAP}%? of\\b`, "g"), "some of"],
  [new RegExp(`${GAP}%?`, "g"), ""],
];

/** Capital letter at the start of a line and after a full stop or label colon (a rule above may have lower-cased one). */
function capitalise(line) {
  return line.replace(/(^|[.!?:]\s+)([a-z])/g, (_m, lead, letter) => lead + letter.toUpperCase());
}

/** Line breaks as real ones and markup tags gone (their words kept). Icons are left for the caller. */
export function stripMarkup(template) {
  return (
    String(template ?? "")
      // Line breaks arrive as real ones, as the two characters "\n", or as <br>.
      .replace(/\\r\\n|\r\n?|\\n/g, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      // Hooks for other game modes, such as "{Augment.Variant.Name.AbilityTooltip}".
      .replace(/\{[A-Za-z][\w.]*\}/g, "")
      .replace(/&nbsp;/g, " ")
  );
}

/** Writes around every GAP, then tidies each line (spaces, stray punctuation, capitals) and drops empty ones. */
export function finishText(text) {
  let out = text;
  for (const [pattern, words] of GAP_RULES) out = out.replace(pattern, words);
  return tidyLines(out);
}

/**
 * One template to plain text. `variables` fills placeholders it knows;
 * `extra` adds fixed ones such as MinUnits.
 */
export function cleanText(template, variables = {}, extra = {}) {
  return fillTemplate(template, (name) => (name in extra ? extra[name] : variableValue(variables, name))).text;
}

/**
 * One template to plain text, asking `valueOf(name)` for each placeholder's
 * number (null or undefined when no source has it). Also says how many
 * placeholders there were and how many had no number (written around).
 */
export function fillTemplate(template, valueOf) {
  let placeholders = 0;
  let gaps = 0;
  const shown = [];
  let text = stripMarkup(template)
    .replace(/%i:[^%\s]+%/g, "")
    // An icon between a number and its word left two spaces; the rules below expect one.
    .replace(/[ \t]{2,}/g, " ");

  text = text.replace(/@([^@\n]+)@/g, (_match, raw) => {
    placeholders++;
    const [name, factor] = raw.split("*");
    const value = valueOf(name.trim());
    if (typeof value !== "number" || !Number.isFinite(value)) {
      gaps++;
      return GAP;
    }
    const written = formatNumber(value * (factor ? Number(factor) || 1 : 1));
    shown.push({ name: name.trim(), text: written });
    return written;
  });

  return { text: finishText(text), placeholders, gaps, shown };
}

function tidyLines(text) {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/\(\s*\)/g, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/ ([.,;:!?])/g, "$1")
        .replace(/^[\s:;,.-]+/, "")
        .trim(),
    )
    .map(capitalise)
    .filter((line) => line.length > 0)
    .join("\n");
}

/**
 * What an item does, in plain words, or null when nothing usable is left.
 * Item numbers sit in `effects`, keyed by name or by a hash of the name.
 * <li> bullets become lines. The grey <tftitemrules> lines (keyword
 * definitions such as "Burn: ...", or flavour such as "This humble hat...")
 * are kept only when the item also says what it does. Hooks into other
 * systems go: @TFTUnitProperty...@ and a {{Keyword}} on its own line. A
 * {{Keyword}} inside a sentence names something only the game fills in, so
 * the text is dropped rather than shown with a hole.
 */
export function itemText(item) {
  const template = String(item?.desc ?? "")
    .replace(/<li>/gi, "<br>")
    .replace(/@TFTUnitProperty[^@]*@/g, "")
    .replace(/(^|<br\s*\/?>)\s*\{\{[^{}]*\}\}\s*(?=<br|$)/gi, "$1");
  if (/\{\{/.test(template)) return null;
  const effects = item?.effects && typeof item.effects === "object" ? item.effects : {};
  const main = cleanText(template.replace(/<tftitemrules>[\s\S]*?<\/tftitemrules>/gi, ""), effects);
  return main ? cleanText(template, effects) : null;
}

/** A unit's ability as { name, text }, or null when the file has none. */
export function abilityText(ability) {
  if (!ability || typeof ability.name !== "string" || !ability.name.trim()) return null;
  const variables = Object.fromEntries(
    (ability.variables ?? [])
      .filter((v) => v && typeof v.name === "string" && Array.isArray(v.value))
      .map((v) => [v.name, v.value[1]]),
  );
  const text = cleanText(ability.desc, variables);
  return text ? { name: ability.name.trim(), text } : null;
}

/**
 * A trait as { summary, steps }: the general sentence, then what each
 * breakpoint gives. The template lists one <row> per breakpoint, in order.
 */
export function traitText(trait) {
  const effects = Array.isArray(trait?.effects) ? trait.effects : [];
  const parts = String(trait?.desc ?? "").split(/<row>/i);
  const summary = cleanText(parts[0], effects[0]?.variables ?? {}, { MinUnits: effects[0]?.minUnits });
  const steps = [];
  parts.slice(1).forEach((row, i) => {
    const effect = effects[i];
    if (!effect || !Number.isInteger(effect.minUnits)) return;
    const body = row.split(/<\/row>/i)[0];
    const text = cleanText(body, effect.variables ?? {}, { MinUnits: effect.minUnits }).replace(
      new RegExp(`^\\(?${effect.minUnits}\\)?\\s*`),
      "",
    );
    if (text) steps.push({ units: effect.minUnits, text: text.replace(/\n+/g, " ") });
  });
  return { summary: summary.replace(/\n+/g, " "), steps };
}
