/**
 * Each unit role's name and built-in rule (how it gains mana, plus its extra
 * effect), as the game's role card shows it. Read from the TFT map's
 * TFTCharacterRoleData entries (map22.bin.json), whose
 * RolesRevampedCharacterRoleNameTra and RolesRevampedDescriptionTra keys
 * point into the TFT string table (tft.stringtable.json, keys lower-cased).
 * Checked against the live files on 2026-11-12: for example ADTank is
 * "Attack Tank" with "Attacks grant 5 Mana.<br>Gain Mana from taking
 * damage.<br>More likely to be targeted.<br><br><tftitemrules>Recommended
 * Items:</tftitemrules>". The recommended-items line is dropped (it lists
 * items, not the rule).
 *
 * Returns { [rawRole]: { name, rule: string[] } } for every role with both
 * strings, keyed by the raw role value units carry ("ADTank").
 */
export function buildRoleRules(map, strings) {
  const table = strings?.entries ?? strings;
  if (!map || typeof map !== "object" || !table || typeof table !== "object") return {};
  const text = (key) => (typeof key === "string" ? table[key.toLowerCase()] : undefined);
  const roles = {};
  for (const entry of Object.values(map)) {
    if (entry?.__type !== "TFTCharacterRoleData" || typeof entry.name !== "string") continue;
    const name = text(entry.RolesRevampedCharacterRoleNameTra);
    const description = text(entry.RolesRevampedDescriptionTra);
    if (typeof name !== "string" || typeof description !== "string") continue;
    const rule = ruleLines(description);
    if (rule.length > 0) roles[entry.name] = { name: name.trim(), rule };
  }
  return roles;
}

/** The rule's lines: split at line breaks, tags and the recommended-items line removed. */
export function ruleLines(description) {
  return description
    .split(/<br\s*\/?>/i)
    .filter((line) => !/tftitemrules/i.test(line))
    .map((line) => line.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
