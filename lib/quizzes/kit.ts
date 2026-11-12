import { resolvePlaceholders } from "@/lib/lessons";
import type { Catalog } from "@/lib/sets/catalog";
import type { LevelOrRollScenario, QuizKit, QuizRules } from "./types";

const ANSWERS = ["level", "roll", "save"] as const;
const STAGE = /^[1-9]-[1-9]$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate the authored "level or roll" scenarios and fill {{placeholders}}
 * from data/rules.json. Throws naming the scenario when anything is off.
 */
export function validateScenarios(raw: unknown, rules: Record<string, unknown>): LevelOrRollScenario[] {
  if (!Array.isArray(raw)) throw new Error("level-or-roll.json must be an array");
  const ids = new Set<string>();
  return raw.map((entry, i) => {
    const label = isRecord(entry) && typeof entry.id === "string" ? entry.id : `#${i}`;
    const fail = (problem: string): never => {
      throw new Error(`Scenario "${label}": ${problem}`);
    };
    if (!isRecord(entry)) return fail("must be an object");
    const text = (field: string) => {
      const value = entry[field];
      if (typeof value !== "string" || value.trim() === "") return fail(`"${field}" must be a non-empty string`);
      return resolvePlaceholders(value, rules);
    };
    const whole = (field: string, min: number) => {
      const value = entry[field];
      if (typeof value !== "number" || !Number.isInteger(value) || value < min) return fail(`"${field}" must be a whole number of at least ${min}`);
      return value;
    };
    const id = text("id");
    if (ids.has(id)) fail("duplicate id");
    ids.add(id);
    const stage = text("stage");
    if (!STAGE.test(stage)) fail(`"stage" must look like 3-2`);
    const answer = entry.answer;
    if (!ANSWERS.includes(answer as (typeof ANSWERS)[number])) fail(`"answer" must be one of ${ANSWERS.join(", ")}`);
    return {
      id,
      stage,
      health: whole("health", 1),
      gold: whole("gold", 0),
      level: whole("level", 1),
      pairs: whole("pairs", 0),
      context: text("context"),
      answer: answer as LevelOrRollScenario["answer"],
      explanation: text("explanation"),
    };
  });
}

/** The quiz kit from the set's catalogue, the scenarios and the rules. Only pictured things are used. */
export function toQuizKit(catalog: Catalog, scenarios: LevelOrRollScenario[], rules: QuizRules): QuizKit {
  const parts = new Map(catalog.components.map((c) => [c.id, c]));
  const recipes = catalog.recipes.filter(
    (item) => item.imageUrl && item.recipe && item.recipe.every((p) => p.imageUrl && parts.has(p.id)),
  );
  const used = new Set(recipes.flatMap((item) => item.recipe!.map((p) => p.id)));
  return {
    units: catalog.units.filter((u) => u.portraitUrl || u.splashUrl),
    traits: catalog.traits,
    recipes,
    components: catalog.components.filter((c) => used.has(c.id)),
    scenarios,
    rules: {
      interestPerGold: rules.interestPerGold,
      interestPerStep: rules.interestPerStep,
      maxInterest: rules.maxInterest,
      maxInterestGold: rules.maxInterestGold,
    },
  };
}
