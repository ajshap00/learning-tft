import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import { firstPlayerFightStage, lossRiseStage, playerDamagePlaceholders } from "@/lib/game/player-damage";
import { getLesson } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { getReplays } from "@/lib/lessons/replays";
import { sceneBoard } from "@/lib/lessons/scenario-scene";
import { allBuilds, tankBase, toughness, type ToughKind } from "@/lib/lessons/team-strength";
import { boardAt, walkStageOf } from "@/lib/boards/example-steps";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

/*
 * Pins where a lesson's words and its picture (or the rule data) must agree,
 * so fixing one file can't quietly break another: each answer is worked out
 * from the same data the picture or rule uses, and compared with the text.
 */

const lookup = getSetLookup(currentSetNumber())!;
const catalog = getCatalog(lookup);

/** Every text file of the curriculum, for wording guards. */
function curriculumFiles(): string[] {
  const roots = ["content/lessons", "content/quizzes", "content/glossary.json", `data/sets/${currentSetNumber()}/advanced-quiz.json`, `data/sets/${currentSetNumber()}/augment-examples.json`];
  const out: string[] = [];
  const walk = (p: string) => {
    if (statSync(p).isDirectory()) for (const f of readdirSync(p)) walk(path.join(p, f));
    else if (p.endsWith(".json")) out.push(p);
  };
  for (const r of roots) walk(path.join(process.cwd(), r));
  return out;
}
const curriculum = curriculumFiles().map((f) => ({ file: path.relative(process.cwd(), f), text: readFileSync(f, "utf8") }));

describe("team strength: the check's key is the picture's tallest attack bar", () => {
  const lesson = getLesson("decisions", "team-strength")!;
  const art = getLessonArt();
  const check = lesson.checks.find((c) => /main tank holds two health items/.test(c.question))!;
  // The check's start and each option's item kind, read from its own words.
  const held: ToughKind[] = ["health", "health"];
  const kindOf = (text: string): ToughKind | null =>
    /armor/i.test(text) ? "armor" : /magic resist/i.test(text) ? "magicResist" : /health/i.test(text) ? "health" : null;

  it("the check exists, deals with attack damage only, and names one item kind per option", () => {
    expect(check, "check about a tank holding two health items").toBeDefined();
    expect(check.question).toMatch(/almost only attack damage/);
    expect(new Set(check.options.map((o) => kindOf(o.text)))).toEqual(new Set(["armor", "magicResist", "health"]));
  });

  it("the key is the option that gives the picture's tank the most toughness against attacks", () => {
    const numbers = art.tough!;
    const score = (text: string) => toughness([...held, kindOf(text)!], numbers).vsAttack;
    const best = [...check.options].sort((a, b) => score(b.text) - score(a.text))[0];
    expect(check.correctOptionId).toBe(best.id);
    // It holds for every tank in the set too, since the stem names none.
    const adds = numbers.adds;
    for (const u of catalog.units) {
      const base = tankBase(u.stats, 2, rules.healthStarMultipliers);
      if (!base) continue;
      const s = (text: string) => toughness([...held, kindOf(text)!], { base, adds }).vsAttack;
      const top = [...check.options].sort((a, b) => s(b.text) - s(a.text))[0];
      expect(top.id, u.name).toBe(check.correctOptionId);
    }
  });

  it("the late-game line pairs health with one resistance, as the attack bars rank it", () => {
    const line = lesson.sections.flatMap((s) => s.lines).find((l) => /mostly one kind of damage/.test(l))!;
    expect(line).toMatch(/pair health with the resistance against that kind/);
    const numbers = art.tough!;
    const best = allBuilds().sort((a, b) => toughness(b, numbers).vsAttack - toughness(a, numbers).vsAttack)[0];
    expect(best.filter((k) => k === "health").length).toBeGreaterThan(0);
    expect(best.filter((k) => k === "armor").length).toBeGreaterThan(0);
    expect(best).not.toContain("magicResist");
  });
});

describe("loss damage: lines about when losses start to cost more follow data/rules.json", () => {
  it("lossRiseStage is the first stage after the first player fight whose base damage is higher", () => {
    const bases = rules.playerDamageBaseByStage;
    const first = firstPlayerFightStage();
    const rise = lossRiseStage();
    expect(rise).toBeGreaterThan(first);
    expect(bases[rise - 1]).toBeGreaterThan(bases[first - 1]);
    for (let s = first + 1; s < rise; s++) expect(bases[s - 1]).toBe(bases[first - 1]);
    expect(playerDamagePlaceholders().lossRiseStage).toBe(rise);
  });

  it("who-gets-the-item names that stage from the data, not a typed one", () => {
    const raw = readFileSync(path.join(process.cwd(), "content/lessons/next-steps/06-who-gets-the-item.json"), "utf8");
    expect(raw).toMatch(/Losses start to cost more from stage \{\{lossRiseStage\}\}/);
    expect(raw).not.toMatch(/By stage 4, when losses start to cost more/);
  });
});

describe("tank defenses: wording leaves room for trait armor", () => {
  it("some trait in the set adds armor, so no line says only base defenses cut each hit", () => {
    const details = JSON.parse(readFileSync(path.join(process.cwd(), `data/sets/${currentSetNumber()}/set-details.json`), "utf8"));
    const traits = Object.values(details.traits ?? {}) as { summary?: string; steps?: { text: string }[] }[];
    const armorTrait = traits.some((t) => /\bArmor\b/.test(`${t.summary ?? ""} ${(t.steps ?? []).map((s) => s.text).join(" ")}`));
    expect(armorTrait).toBe(true);
    for (const { file, text } of curriculum) expect(text, file).not.toMatch(/own base defen[cs]es|cut only by the tank's own/);
  });
});

describe("tank targeting: text agrees with the role rules", () => {
  const roles = lookup.roleRules();
  const tankRoles = Object.entries(roles).filter(([id]) => /Tank$/.test(id));
  it("every tank role says it is more likely to be targeted", () => {
    expect(tankRoles.length).toBeGreaterThan(0);
    for (const [id, r] of tankRoles) expect(r.rule.join(" "), id).toMatch(/More likely to be targeted/);
  });
  it("no line says being a tank doesn't draw enemy attacks", () => {
    const denial = /(doesn'?t|does not|don'?t|do not) make (enemies|them|units) target|tanks? (aren'?t|are not|isn'?t|is not) (any )?more likely to be targeted/i;
    for (const { file, text } of curriculum) expect(text, file).not.toMatch(denial);
  });
});

describe("contest wording follows rule 3b (docs/rules/spending.md)", () => {
  it("a 3-star plan's one-rival line keeps the race exception, and no unconditional 'items still fit'", () => {
    const lesson = getLesson("next-steps", "scouting-and-pivoting")!;
    const lines = lesson.sections.flatMap((s) => s.lines);
    const oneRival = lines.find((l) => /needs a 3-star, one rival/.test(l));
    expect(oneRival).toMatch(/unless you hold clearly more copies/);
    for (const { file, text } of curriculum) {
      expect(text, file).not.toMatch(/one is enough for a 3-star|One is enough when your plan needs a 3-star/);
      expect(text, file).not.toMatch(/Either way, your items still fit/);
    }
  });
});

describe("item calls r3: the front-row unit the tank replaces comes from the board's stage walk", () => {
  const replay = getReplays("item-calls").find((r) => r.id === "r3")!;
  const s = replay.situations.find((x) => x.id === "tank-item-early")!;
  const b = sceneBoard(s.scene)!;
  const level = s.state.level;
  const now = boardAt(b, walkStageOf(s.state.stage), level);
  const next = boardAt(b, walkStageOf(s.state.stage), level + 1);
  const front = (ps: typeof now) => ps.filter((p) => p.row <= 1);
  const nextIds = new Set(next.map((p) => p.unit.id));
  const leaving = front(now).filter((p) => !nextIds.has(p.unit.id));

  it("the main tank is off the board now and joins at the next level, in front", () => {
    expect(now.some((p) => p.unit.id === b.tankId)).toBe(false);
    expect(front(next).some((p) => p.unit.id === b.tankId)).toBe(true);
  });
  it("some, but not all, front-row units leave when it joins, so the text names the one it replaces", () => {
    expect(leaving.length).toBeGreaterThan(0);
    expect(leaving.length).toBeLessThan(front(now).length);
    expect(front(now).every((p) => p.items.length === 0)).toBe(true);
    const option = s.options.find((o) => o.id === "front")!;
    expect(option.text).toMatch(/the front-row unit your main tank will replace/);
    expect(s.why.join(" ")).toMatch(/sell the unit it replaces/);
    expect(s.why.join(" ")).not.toMatch(/sell the front-row unit\b/);
  });
});

describe("finished items: the owner's split rule", () => {
  it("no line says a finished item can't be split without the augment exception", () => {
    for (const { file, text } of curriculum) {
      for (const m of text.matchAll(/[^."]*can'?t be split[^."]*/g)) expect(m[0], `${file}: ${m[0]}`).toMatch(/normally/);
    }
  });
});

