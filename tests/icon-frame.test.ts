import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRAME_COLOURS, frameOverlay, hasBakedFrame, readPng, writePng } from "../scripts/lib/icon-frame.mjs";
import { loadSetFile } from "@/lib/sets";

const RED = FRAME_COLOURS.artifact as [number, number, number];
const SIZE = 32;
const EDGE = 2;

/** A test icon: `seed`-coloured art, with (or without) a red frame EDGE pixels wide. */
function icon(seed: number, framed: boolean): Uint8Array {
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const edge = x < EDGE || y < EDGE || x >= SIZE - EDGE || y >= SIZE - EDGE;
      const art = [(seed * 53 + x * 7) % 256, (seed * 97 + y * 5) % 256, (seed * 31 + x + y) % 256];
      rgba.set([...(framed && edge ? RED : art), 255], (y * SIZE + x) * 4);
    }
  }
  return writePng(SIZE, SIZE, rgba);
}

describe("icon frames", () => {
  it("reads back what it writes", () => {
    const png = readPng(icon(3, true));
    expect([png.width, png.height]).toEqual([SIZE, SIZE]);
    expect(png.pixel(0, 0)).toEqual(RED);
  });

  it("tells framed icons from bare ones", () => {
    expect(hasBakedFrame(icon(1, true), RED)).toBe(true);
    expect(hasBakedFrame(icon(1, false), RED)).toBe(false);
  });

  it("recovers the frame from framed icons: their shared pixels, the rest clear", () => {
    const overlay = frameOverlay([1, 2, 3, 4, 5, 6].map((seed) => icon(seed, true)));
    expect(overlay?.size).toBe(SIZE);
    const png = readPng(overlay!.png);
    expect(png.pixel(0, 0)).toEqual(RED);
    expect(png.pixel(SIZE - 1, SIZE / 2)).toEqual(RED);
    expect(png.pixel(SIZE / 2, SIZE / 2)).toEqual([0, 0, 0]);
  });

  it("needs a handful of framed icons", () => {
    expect(frameOverlay([icon(1, true), icon(2, true)])).toBeNull();
  });

  it("ships a frame for each kind, and the current set marks its bare artifact and radiant icons", () => {
    for (const kind of Object.keys(FRAME_COLOURS)) {
      const png = readPng(readFileSync(`public/item-frames/${kind}.png`));
      expect(png.width).toBeGreaterThan(0);
    }
    const details = loadSetFile<{ items: Record<string, { category?: string; unframedIcon?: boolean }> }>("set-details.json");
    const marked = Object.values(details.items).filter((item) => item.unframedIcon);
    expect(marked.every((item) => item.category === "artifact" || item.category === "radiant")).toBe(true);
  });
});
