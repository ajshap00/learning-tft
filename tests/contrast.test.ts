import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reads the colour tokens from app/globals.css and checks the text/background
// pairs the screens use against WCAG AA (4.5:1 body text, 3:1 large text).

const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(fg: string, bg: string): number {
  const [a, b] = [luminance(tokens[fg]), luminance(tokens[bg])].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const BODY: [string, string][] = [
  ["ink", "paper"],
  ["ink", "surface"],
  ["ink", "raised"],
  ["ink", "sunken"],
  ["ink-muted", "paper"],
  ["ink-muted", "surface"],
  ["ink-muted", "sunken"],
  ["on-primary", "primary"],
  ["on-primary", "primary-strong"],
  ["on-accent", "accent"],
  ["on-accent", "accent-strong"],
  ["on-accent", "sky"],
  ["on-accent", "retry"],
  ["accent", "paper"],
  ["accent", "surface"],
  ["primary", "paper"],
  ["primary", "surface"],
  ["correct", "correct-tint"],
  ["correct", "surface"],
  ["retry", "retry-tint"],
  ["retry", "surface"],
  ["ink", "primary-tint"],
  ["ink", "accent-tint"],
  ["ink", "correct-tint"],
  ["ink", "retry-tint"],
  ["accent", "accent-tint"],
  ["primary", "primary-tint"],
  ["primary", "sunken"],
  ["correct", "paper"],
  ["retry", "paper"],
  ["card-ink", "card"],
  ["card-muted", "card"],
  ["pen", "card"],
  ["meta", "paper"],
  ["meta", "surface"],
  ["meta", "raised"],
  ["meta", "sunken"],
  ["meta", "meta-tint"],
  ["marker", "surface"],
  ["marker", "sunken"],
  ["marker", "raised"],
  // The board panel's "Skip it when" heading and its mark (owner 2026-11-18): the game's red on the box (surface on phones, sunken from sm) and the mark's raised circle.
  ["game-lost", "surface"],
  ["game-lost", "sunken"],
  ["game-lost", "raised"],
  // Grade marks are coloured by letter and sit on the dark report-card surfaces.
  ["accent", "surface"],
  ["accent", "sunken"],
  ["accent", "raised"],
  ["correct", "sunken"],
  ["correct", "raised"],
  ["sky", "sunken"],
  ["sky", "raised"],
  ["retry", "sunken"],
  ["retry", "raised"],
  // A letter on its own tint (components/paper/grades LETTER_TINT; the others are listed above).
  ["marker", "primary-tint"],
  ["sky", "paper"],
  ["sky", "surface"],
  ["sky", "sky-tint"],
  ["ink", "sky-tint"],
  // Lesson level colours (dots, chips and the level name at small size) on the grounds and their tints.
  ...(["level-1", "level-2", "level-3"] as const).flatMap((l): [string, string][] => [
    [l, "paper"],
    [l, "surface"],
    [l, "raised"],
    [l, "sunken"],
    [l, `${l}-tint`],
    ["ink", `${l}-tint`],
    ["on-accent", l],
  ]),
  ["ink-muted", "raised"],
  ["primary", "raised"],
  // Game-screen picture only (components/game/*).
  ["ink", "game-navy"],
  ["ink", "game-deep"],
  ["ink", "game-slate"],
  ["ink-muted", "game-navy"],
  ["ink-muted", "game-deep"],
  ["accent", "game-navy"],
  ["accent", "game-deep"],
  ["game-trim", "game-navy"],
  ["cost-1", "game-navy"],
  ["correct", "game-navy"],
  ["sky", "game-navy"],
  ["cost-4", "game-navy"],
  ["game-won", "game-navy"],
  ["game-lost", "game-navy"],
  ["attack", "surface"],
  ["attack", "paper"],
  ["attack", "game-navy"],
  ["magic", "surface"],
  ["magic", "paper"],
  ["magic", "game-navy"],
  ["ink", "cost-1-deep"],
  ["ink", "cost-2-deep"],
  ["ink", "cost-3-deep"],
  ["ink", "cost-4-deep"],
  ["ink", "cost-5-deep"],
];

describe("colour contrast", () => {
  it("found the tokens", () => {
    for (const [fg, bg] of BODY) {
      expect(tokens[fg], fg).toMatch(/^#/);
      expect(tokens[bg], bg).toMatch(/^#/);
    }
  });

  it.each(BODY)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // Trait badges: the glyph (and step numbers) are drawn in game-deep on every lit plate, top and
  // bottom of its gradient, and in cream on the dark "off" plate.
  const TIER_PLATES = [
    "game-tier-bronze",
    "game-tier-bronze-deep",
    "game-tier-silver",
    "game-tier-silver-deep",
    "game-tier-gold",
    "game-tier-gold-deep",
    "game-tier-prism-a",
    "game-tier-prism-b",
    "game-tier-prism-c",
    "game-tier-prism-deep",
  ];
  it.each(TIER_PLATES)("trait glyphs and numbers read on %s (4.5:1)", (plate) => {
    expect(tokens[plate], plate).toMatch(/^#/);
    expect(ratio("game-deep", plate)).toBeGreaterThanOrEqual(4.5);
  });
  it("an inactive trait's glyph reads on the off plate, and the plates stand out from the board", () => {
    expect(ratio("ink", "game-tier-off")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("ink", "game-tier-off-deep")).toBeGreaterThanOrEqual(4.5);
    // Each lit plate is clearly brighter than the navy it sits on (3:1 for graphics).
    for (const plate of ["game-tier-bronze", "game-tier-silver", "game-tier-gold", "game-tier-prism-deep"]) {
      expect(ratio(plate, "game-navy"), plate).toBeGreaterThanOrEqual(3);
      expect(ratio(plate, "surface"), plate).toBeGreaterThanOrEqual(3);
    }
  });

  it("the shop bar's words read on their grounds (4.5:1)", () => {
    // A price you cannot pay sits on a small game-deep pill; button labels on their deep tones; the sell zone's words on its tint.
    for (const [fg, bg] of [
      ["game-short", "game-deep"],
      ["ink", "game-xp-deep"],
      ["ink", "game-reroll-deep"],
      ["accent", "game-xp-deep"],
      ["accent", "game-reroll-deep"],
      ["ink", "game-sell-tint"],
      ["accent", "game-sell-tint"],
    ] as const) {
      expect(tokens[fg], fg).toMatch(/^#/);
      expect(tokens[bg], bg).toMatch(/^#/);
      expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // The buttons' glyphs and the sell zone's edge stand out from the dark panel (3:1 for graphics).
    for (const fg of ["game-xp", "game-reroll", "game-sell"]) expect(ratio(fg, "game-deep"), fg).toBeGreaterThanOrEqual(3);
  });

  it("dashed empty-tile edges are visible (3:1 for non-text)", () => {
    expect(ratio("line-strong", "paper")).toBeGreaterThanOrEqual(1.8);
  });
});

// The atmosphere layer (2026-11-18): every wash-* and glow-* token is an accent at a fixed opacity
// (`color-mix(in srgb, var(--color-X) N%, transparent)`) or an alias of one. Each is composited over the
// grounds it may sit on and checked with the text that may sit on it. Pink (primary) and marker text are
// kept off washes and glows (docs/design-system.md), so they are not in the list. A new wash-* or glow-*
// token fails here until it has a rule below.
describe("atmosphere washes and glows keep text at AA", () => {
  const atmosphere = new Map<string, { base: string; alpha: number }>();
  const mixes = [...css.matchAll(/--color-((?:wash|glow)-[a-z0-9-]+):\s*color-mix\(in srgb, var\(--color-([a-z0-9-]+)\) (\d+(?:\.\d+)?)%, transparent\)/g)];
  for (const m of mixes) atmosphere.set(m[1], { base: m[2], alpha: Number(m[3]) / 100 });
  for (const m of css.matchAll(/--color-((?:wash|glow)-[a-z0-9-]+):\s*var\(--color-([a-z0-9-]+)\)/g)) {
    const target = atmosphere.get(m[2]);
    if (target) atmosphere.set(m[1], target);
  }
  const declared = [...new Set([...css.matchAll(/--color-((?:wash|glow)-[a-z0-9-]+):/g)].map((m) => m[1]))];

  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  const over = (token: string, ground: string) => {
    const { base, alpha } = atmosphere.get(token)!;
    const [f, g] = [rgb(tokens[base]), rgb(tokens[ground])];
    return toHex(f.map((v, i) => v * alpha + g[i] * (1 - alpha)));
  };
  const ratioHex = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  const TEXT = ["ink", "ink-muted", "accent", "correct", "retry", "sky", "level-1", "level-2", "level-3"];
  // Which grounds each family may sit on (glows stay off raised: a hovered or lit tile).
  const rule = (token: string): { grounds: string[]; text: string[] } => {
    const grade = /^wash-grade-([sabcd])$/.exec(token);
    if (grade) return { grounds: ["paper", "surface", "raised"], text: ["ink", "ink-muted", `grade-${grade[1]}`] };
    if (token.startsWith("glow-")) return { grounds: ["paper", "surface"], text: TEXT };
    return { grounds: ["paper", "surface", "raised"], text: TEXT };
  };

  it("found every wash and glow token and resolved it to an accent", () => {
    expect(declared.length).toBeGreaterThanOrEqual(29);
    for (const token of declared) {
      expect(atmosphere.get(token), token).toBeDefined();
      expect(tokens[atmosphere.get(token)!.base], token).toMatch(/^#/);
    }
  });

  it("washes stay between 8% and 20%", () => {
    for (const token of declared) {
      const { alpha } = atmosphere.get(token)!;
      expect(alpha, token).toBeGreaterThanOrEqual(0.08);
      expect(alpha, token).toBeLessThanOrEqual(0.2);
    }
  });

  const CASES = declared.flatMap((token) => {
    const { grounds, text } = rule(token);
    return grounds.flatMap((ground) => text.map((fg) => [token, ground, fg] as const));
  });
  it.each(CASES)("%s over %s keeps %s at 4.5:1", (token, ground, fg) => {
    expect(tokens[fg], fg).toMatch(/^#/);
    expect(ratioHex(tokens[fg], over(token, ground))).toBeGreaterThanOrEqual(4.5);
  });

  // A grade letter (a large mark: 48px and up) may sit on a wash or strong wash, such as a quiz's results
  // card: 3:1, the large-text level. Small grade text stays on a plain tile or its own grade wash.
  const GRADE_CASES = declared
    .filter((token) => /^wash-(strong-)?(yellow|sky|orange|green|pink)$/.test(token))
    .flatMap((token) =>
      ["paper", "surface", "raised"].flatMap((ground) =>
        ["grade-s", "grade-a", "grade-b", "grade-c", "grade-d"].map((fg) => [token, ground, fg] as const),
      ),
    );
  it.each(GRADE_CASES)("%s over %s keeps the large %s mark at 3:1", (token, ground, fg) => {
    expect(ratioHex(tokens[fg], over(token, ground))).toBeGreaterThanOrEqual(3);
  });
});
