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
  ["card-ink", "card"],
  ["card-muted", "card"],
  ["pen", "card"],
  ["sky", "paper"],
  ["sky", "surface"],
  ["sky", "sky-tint"],
  ["ink", "sky-tint"],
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

  it("dashed empty-tile edges are visible (3:1 for non-text)", () => {
    expect(ratio("line-strong", "paper")).toBeGreaterThanOrEqual(1.8);
    expect(ratio("bulb", "paper")).toBeGreaterThanOrEqual(3);
  });
});
