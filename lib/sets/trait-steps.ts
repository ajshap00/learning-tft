/**
 * Trait steps for reading. The game files write each step for a tooltip with
 * stat icons and a table, so once the icons are gone some rows read as
 * fragments: a bare "25", "4% Durability or 20% Durability" (team value, then
 * the trait units' value), "and the ..." carrying on from the row above, or
 * two rows for the same unit count. These rules tidy any set's text without
 * naming one: the words they add (the stat, the trait's own units) come from
 * the trait's summary. The data files stay as fetched.
 */
export type TraitStep = { units: number; text: string };

/** "Your team gains 12 Armor and Magic Resist. ..." */
const TEAM_GAINS = /^Your team gains\b/;
/** The trait's own units in a team trait: "Defenders gain more", "Rapidfire champions gain more", "increased for Invokers". */
const OWN_UNITS = /\b([A-Z][\w']*(?: champions)?) gain more\b|\bincreased for ([A-Z][\w']*)/;
/** A step that is only a number: "25", "35%". */
const BARE_NUMBER = /^[+-]?\d+(?:\.\d+)?%?$/;
/** Two values, team then own units: "4% Durability or 20% Durability", "1 Mana Regen | 3 Mana Regen". */
const TWO_VALUES = /^([+-]?\d[^|]*?)\s+(?:or|\|)\s+([+-]?\d[^|]*)$/;
/** A step that opens with a bare number and goes on to another: "4.5% and 3% Heal." */
const LEADING_BARE = /^([+-]?\d+(?:\.\d+)?%?) and (?=[+-]?\d)/;
/**
 * The stat a summary gives: "Your team gains 12 Armor and Magic Resist.", "Adaptors gain Ability Power or Attack
 * Damage, ..." or "Each Pixie grants Fae champions Attack Damage and Ability Power, ...".
 */
const STAT_AFTER_TEAM = /^Your team gains (?:[+-]?\d+(?:\.\d+)?%? )?([A-Z][A-Za-z ]*?)[.,]/;
const STAT_AFTER_GAIN = /\b(?:gains?|grants?)(?: [A-Z][\w']* champions)? (?:[+-]?\d+(?:\.\d+)?%? )?([A-Z][A-Za-z ]*?)[.,]/;

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Two rows for the same count become one, each sentence said once. */
function mergeSameCount(steps: TraitStep[]): TraitStep[] {
  const merged: TraitStep[] = [];
  for (const step of steps) {
    const last = merged[merged.length - 1];
    if (last && last.units === step.units) {
      const seen = sentences(last.text);
      const extra = sentences(step.text).filter((s) => !seen.includes(s));
      last.text = [...seen, ...extra].join(" ");
    } else {
      merged.push({ ...step });
    }
  }
  return merged;
}

/** The trait's own units when its summary splits a team bonus from theirs, else null. */
function ownUnits(summary: string): string | null {
  if (!TEAM_GAINS.test(summary)) return null;
  const match = summary.match(OWN_UNITS);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function statWord(summary: string): string | null {
  return summary.match(STAT_AFTER_TEAM)?.[1]?.trim() || summary.match(STAT_AFTER_GAIN)?.[1]?.trim() || null;
}

function tidyText(text: string, summary: string, own: string | null): string {
  let out = text.trim();
  // Carries on from the row above: "and the ..." adds a thing, "and grant ..." adds an effect.
  const lead = out.match(/^and\s+/i);
  if (lead) {
    const rest = out.slice(lead[0].length);
    out = `${/^(?:the|a|an|\d)\b/i.test(rest) ? "Adds" : "Also"} ${rest}`;
  }
  const stat = statWord(summary);
  if (stat && BARE_NUMBER.test(out)) out = `${out} ${stat}`;
  else if (stat) out = out.replace(LEADING_BARE, (_m, n: string) => `${n} ${stat}, `);
  if (own) {
    const two = out.match(TWO_VALUES);
    if (two) return `Team: ${two[1]} · ${own}: ${two[2]}`;
    if (/^[+-]?\d/.test(out)) return `${own}: ${out}`;
  }
  return out;
}

/** The steps of one trait, tidied for reading (see the file comment). */
export function tidyTraitSteps(summary: string, steps: TraitStep[]): TraitStep[] {
  const own = ownUnits(summary);
  return mergeSameCount(steps).map((step) => ({ units: step.units, text: tidyText(step.text, summary, own) }));
}

/**
 * A summary with labelled parts written one after another ("... in different ways. Yorick: +30% Health Azir:
 * +20% Damage", "Shred: Reduce Magic Resist Sunder: Reduce Armor"): the game files set each "Label: value" on
 * its own line, which is lost once the text is flattened, so each label runs into the value before it. A label
 * that follows a value (not the end of a sentence) gets a " · " before it. The label is the longest of `names`
 * (the set's unit names) that ends just before the colon, else the one capitalised word there. The data files
 * stay as fetched.
 */
export function tidyTraitSummary(summary: string, names: readonly string[] = []): string {
  const known = [...new Set(names)].filter(Boolean).sort((a, b) => b.length - a.length);
  let out = "";
  let from = 0;
  for (const colon of summary.matchAll(/:(?=\s)/g)) {
    const at = colon.index;
    const before = summary.slice(from, at);
    from = at + 1;
    const name = known.find((n) => before.endsWith(n) && /(?:^|\s)$/.test(before.slice(0, -n.length)));
    const label = name ?? before.match(/(?<=^|\s)[A-Z][\w'’-]*$/)?.[0];
    const value = label ? before.slice(0, -label.length).trimEnd() : "";
    out += value.trim() && !/[.!?;:·]$/.test(value) ? `${value} · ${label}:` : `${before}:`;
  }
  return out + summary.slice(from);
}
