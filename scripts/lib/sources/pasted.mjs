/**
 * Readers for comps the owner pasted by hand (saved as text files in
 * .cache/reference/sources/, gitignored): sites we do not fetch, or facts a
 * site shows only on its page. Each turns its file into the common record
 * shape (./record.mjs). Names are resolved through the set catalogue
 * (`makeResolver`); a name that does not resolve is reported, never guessed.
 * Tier letters and a site's own descriptive tags are never read, and a
 * site's comp name is never kept (the tactics.tools tags reader reads it
 * only to find the units it names).
 */
import { dataLines, difficultyOf, styleOfLevelling, unique } from "./record.mjs";

/** @typedef {import("./record.mjs").SourceComp} SourceComp */
/** @typedef {import("./record.mjs").SourceResult} SourceResult */
/** @typedef {ReturnType<import("./record.mjs").makeResolver>} Resolver */

/** "Ahri[jeweled-gauntlet, spear-of-shojin]" or "Lux (Lunar)[...]" or "Taric": a unit name and its item slugs. */
function unitWithItems(text) {
  const m = /^(.*?)\s*(?:\[([^\]]*)\])?\s*$/.exec(text.trim());
  return { name: (m?.[1] ?? "").trim(), slugs: (m?.[2] ?? "").split(",").map((s) => s.trim()).filter(Boolean) };
}

/**
 * Mobalytics comps, pasted (one comp a line):
 * `name | patch | style | difficulty | tier letter | units`, units as
 * `Unit[item-slug, item-slug]; Unit; ...`. The name and tier letter are skipped. Style
 * "Fast 8" / "Level 7 Slow Roll" (a reroll at 7: `styleOfLevelling`). The
 * paste does not mark the carry: it is the first listed unit holding two or
 * more items that is not a tank (`isTank`), else the first unit with items,
 * and is marked `carryInferred`. A row for another patch than `patch` is left
 * out and reported. No numbers, no board spaces.
 * @param {string} text
 * @param {{ resolver: Resolver, patch: string | null, isTank: (id: string) => boolean, file?: string }} ctx
 * @returns {SourceResult}
 */
export function readMobalyticsPaste(text, { resolver, patch, isTank, file = "paste" }) {
  const skipped = [];
  const records = [];
  for (const { line, number } of dataLines(text)) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 6) {
      skipped.push(`${file} line ${number}: not six cells`);
      continue;
    }
    const [, rowPatch, style, difficulty, , unitList] = cells;
    if (patch && rowPatch !== patch) {
      skipped.push(`${file} line ${number}: patch ${rowPatch}, not ${patch}`);
      continue;
    }
    const units = unitList
      .split(";")
      .map(unitWithItems)
      .filter((u) => u.name)
      .flatMap((u) => {
        const id = resolver.unit(u.name);
        if (!id) return [];
        const items = u.slugs.map((s) => resolver.item(s)).filter(Boolean).slice(0, 3);
        return [{ unit: id, items }];
      });
    if (units.length === 0) continue;
    const carry = units.find((u) => u.items.length >= 2 && !isTank(u.unit)) ?? units.find((u) => u.items.length > 0) ?? units[0];
    records.push({
      source: "mobalytics",
      sourceId: `${file}:${number}`,
      order: records.length,
      listed: true,
      carry: carry.unit,
      carryInferred: /** @type {true} */ (true),
      units,
      style: styleOfLevelling(style),
      difficulty: difficultyOf(difficulty),
      emblems: [],
    });
  }
  return { sets: [], patch, completeList: true, records, unresolved: [...skipped] };
}

/** The lines of one `## <heading>` section of a pasted file (up to the next `## ` heading that is not a format note). */
function section(text, heading) {
  const lines = String(text ?? "").split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith("## ") && l.includes(heading));
  if (start === -1) return "";
  const out = [];
  for (const line of lines.slice(start + 1)) {
    if (/^## /.test(line) && !/^## (Per comp|name)\b/i.test(line)) break;
    if (/^## /.test(line)) continue;
    out.push(line);
  }
  return out.join("\n");
}

/**
 * MetaTFT's comps page, pasted (section "MetaTFT comps page"): per comp
 * `name | style | difficulty | emblem flag | units`, units listed carries
 * first, "Unit (holds X Emblem)" where the page shows the emblem's holder.
 * The name is skipped. Kept: the difficulty word, the "X Emblem required" flag (`required`), the
 * style and the units, so the comp can be matched to its MetaTFT cluster by
 * units. The page's numbers cover only its last few days and are not read
 * (the fetch saves the whole patch's). Carry: the first unit.
 * @param {string} text
 * @param {{ resolver: Resolver, file?: string }} ctx
 * @returns {SourceResult}
 */
export function readMetaTftPagePaste(text, { resolver, file = "paste" }) {
  const records = [];
  const skipped = [];
  for (const { line, number } of dataLines(section(text, "MetaTFT comps page"))) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 5) {
      skipped.push(`${file} MetaTFT line ${number}: not five cells`);
      continue;
    }
    const [, style, difficulty, flag, unitList] = cells;
    const units = [];
    const emblems = [];
    for (const part of unitList.split(",").map((s) => s.trim()).filter(Boolean)) {
      const m = /^(.*?)\s*\(holds\s+(.+?)\)\s*$/i.exec(part);
      const id = resolver.unit(m ? m[1] : part);
      if (!id) continue;
      const held = m ? resolver.item(m[2]) : null;
      units.push({ unit: id, items: held ? [held] : [] });
    }
    const required = /^(.+?)\s+required$/i.exec(flag);
    const emblem = required ? resolver.item(required[1]) : null;
    if (emblem) emblems.push({ item: emblem, required: /** @type {true} */ (true) });
    if (units.length === 0) continue;
    records.push({
      source: "metatft-page",
      sourceId: `${file}:${number}`,
      order: records.length,
      listed: true,
      carry: units[0].unit,
      units,
      style: styleOfLevelling(style),
      difficulty: difficultyOf(difficulty),
      emblems,
    });
  }
  return { sets: [], patch: null, completeList: true, records, unresolved: skipped };
}

/**
 * Finds unit and trait names inside a comp name ("Vanguard Morgana &
 * Sentinel", "Riftbeast Elder Dragon & Draven"): word runs, longest first,
 * that are a unit's catalogue name or a trait's. Words that are neither are
 * ignored. Returns unit ids and trait ids in the order they appear.
 * @param {string} name
 * @param {Resolver} resolver
 */
export function namesInTitle(name, resolver) {
  const words = String(name).split(/\s*&\s*|\s+/).filter(Boolean);
  const units = [];
  const traits = [];
  for (let i = 0; i < words.length; ) {
    let step = 1;
    for (let j = words.length; j > i; j--) {
      const run = words.slice(i, j).join(" ");
      const unit = resolver.unitByKey(run.toLowerCase().replace(/[^a-z0-9]/g, ""));
      if (unit) {
        units.push(unit);
        step = j - i;
        break;
      }
      const trait = j === i + 1 ? resolver.trait(run) : null;
      if (trait) {
        traits.push(trait);
        break;
      }
    }
    i += step;
  }
  return { units: unique(units), traits: unique(traits) };
}

/**
 * tactics.tools' team compositions, pasted (section "tactics.tools team
 * compositions"): per comp `name | style | dependency tags | other tags`.
 * Only the dependency tags are facts we keep ("Items Dependent", "Emblems
 * Dependent"); the other tags are the site's own descriptions and are never
 * read. The row has no unit list, so its units are the unit names in its
 * comp name (`namesInTitle`; the name itself is not kept) and the record is `partial`: it is matched to a
 * comp by those units, its trait and its style, a weaker match than by full
 * boards. Carry: the first named unit.
 * @param {string} text
 * @param {{ resolver: Resolver, file?: string }} ctx
 * @returns {SourceResult & { records: (SourceComp & { traits: string[] })[] }}
 */
export function readTacticsTagsPaste(text, { resolver, file = "paste" }) {
  const records = [];
  const skipped = [];
  for (const { line, number } of dataLines(section(text, "tactics.tools team compositions"))) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 3) {
      skipped.push(`${file} tactics.tools line ${number}: not three cells`);
      continue;
    }
    const [name, style, deps] = cells;
    const { units, traits } = namesInTitle(name, resolver);
    if (units.length === 0) {
      skipped.push(`${file} tactics.tools line ${number}: no unit name in "${name}"`);
      continue;
    }
    const tags = deps.split(",").map((t) => t.trim().toLowerCase());
    records.push({
      source: "tactics-tags",
      sourceId: `${file}:${number}`,
      order: records.length,
      listed: true,
      carry: units[0],
      units: units.map((unit) => ({ unit, items: [] })),
      partial: /** @type {true} */ (true),
      traits,
      style: styleOfLevelling(style),
      difficulty: null,
      emblems: [],
      tags: { itemsDependent: tags.includes("items dependent"), emblemsDependent: tags.includes("emblems dependent") },
    });
  }
  return { sets: [], patch: null, completeList: false, records, unresolved: skipped };
}
