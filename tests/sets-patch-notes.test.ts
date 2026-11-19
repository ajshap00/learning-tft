import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/*
 * Each change the official patch notes list (in our own words, in
 * data/sets/<set>/patch-notes-<patch>.json) must show in that set's
 * set-details.json while data/sets/current.json names that patch. It catches
 * game files that lag the live game (owner, 2026-11-19: the 18.7 files still
 * held 18.6 values; scripts/lib/site-override.mjs), and a patch flip that
 * forgot a change. Notes files for older patches are not checked.
 */

type Check =
  | { type: "unitTraits"; unit: string; includes: string }
  | { type: "abilityNumbers" | "scaled"; unit: string; values: number[]; was?: number[] }
  | { type: "unitStat"; unit: string; stat: string; value: unknown }
  | { type: "traitText"; trait: string; units?: number; contains: string }
  | { type: "traitTexts"; trait: string; steps: Record<string, string> }
  | { type: "augmentText"; augment: string; contains: string }
  | { type: "notInData"; reason: string };
type NotesFile = { patch: string; set: number; changes: { what: string; check: Check }[] };
type Segment = string | { n: number[] };
type Details = {
  units: Record<string, { traits: string[]; stats: Record<string, unknown>; ability?: { lines: Segment[][] } }>;
  traits: Record<string, { summary: string; steps: { units: number; text: string }[] }>;
  augments: Record<string, { text?: string }>;
  siteOverride?: { patch: string; changes: { kind: string; id: string }[] };
};

const root = path.join(process.cwd(), "data", "sets");
const current = JSON.parse(readFileSync(path.join(root, "current.json"), "utf8")) as { setNumber: number; patch: string };
const notesPath = path.join(root, String(current.setNumber), `patch-notes-${current.patch}.json`);
const notes: NotesFile | null = existsSync(notesPath) ? JSON.parse(readFileSync(notesPath, "utf8")) : null;
const details = JSON.parse(readFileSync(path.join(root, String(current.setNumber), "set-details.json"), "utf8")) as Details;

const numberRuns = (unit: string) =>
  (details.units[unit]?.ability?.lines ?? []).flatMap((line) => line.filter((s): s is { n: number[] } => typeof s !== "string").map((s) => s.n));
const stepText = (trait: string, units?: number) => {
  const t = details.traits[trait];
  if (!t) return "";
  return units === undefined ? [t.summary, ...t.steps.map((s) => s.text)].join(" ") : (t.steps.find((s) => s.units === units)?.text ?? "");
};

describe.runIf(notes)(`patch notes ${current.patch}: every listed change shows in set-details`, () => {
  it("the notes file is for the current set and patch", () => {
    expect(notes!.patch).toBe(current.patch);
    expect(notes!.set).toBe(current.setNumber);
  });
  for (const { what, check } of notes?.changes ?? []) {
    it(what, () => {
      switch (check.type) {
        case "unitTraits":
          expect(details.units[check.unit]?.traits).toContain(check.includes);
          break;
        case "abilityNumbers":
        case "scaled":
          expect(numberRuns(check.unit)).toContainEqual(check.values);
          if (check.was) expect(numberRuns(check.unit)).not.toContainEqual(check.was);
          break;
        case "unitStat":
          expect(details.units[check.unit]?.stats[check.stat]).toEqual(check.value);
          break;
        case "traitText":
          expect(stepText(check.trait, check.units)).toContain(check.contains);
          break;
        case "traitTexts":
          for (const [units, text] of Object.entries(check.steps)) expect(stepText(check.trait, Number(units))).toContain(text);
          break;
        case "augmentText":
          expect(details.augments[check.augment]?.text ?? "").toContain(check.contains);
          break;
        case "notInData":
          expect(check.reason.length).toBeGreaterThan(0);
          break;
      }
    });
  }
});

describe("site override (scripts/lib/site-override.mjs)", () => {
  const overrideFiles = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(root, d.name, "site-override.json")))
    .map((d) => ({ set: Number(d.name), file: JSON.parse(readFileSync(path.join(root, d.name, "site-override.json"), "utf8")) }));

  it("an override is recorded in set-details only for the patch it names, and only for ids in its scope", () => {
    const override = overrideFiles.find((o) => o.set === current.setNumber)?.file;
    if (!details.siteOverride) return;
    expect(override?.patch).toBe(details.siteOverride.patch);
    expect(details.siteOverride.patch).toBe(current.patch);
    const scope = new Set([...(override.scope.traits ?? []), ...(override.scope.units ?? []), ...(override.scope.augments ?? [])]);
    for (const change of details.siteOverride.changes) expect(scope.has(change.id), `${change.kind} ${change.id}`).toBe(true);
  });
});
