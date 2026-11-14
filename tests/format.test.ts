import { describe, expect, it } from "vitest";
import { countWord, listWords, longDate, ordinal, timeAgo } from "@/lib/format";

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [8, "8th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
  ])("%i is %s", (n, text) => {
    expect(ordinal(n)).toBe(text);
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-11T12:00:00Z");
  const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms), now);

  it("reads naturally", () => {
    expect(ago(10_000)).toBe("just now");
    expect(ago(60_000)).toBe("a minute ago");
    expect(ago(5 * 60_000)).toBe("5 minutes ago");
    expect(ago(60 * 60_000)).toBe("an hour ago");
    expect(ago(3 * 60 * 60_000)).toBe("3 hours ago");
    expect(ago(24 * 60 * 60_000)).toBe("yesterday");
    expect(ago(4 * 24 * 60 * 60_000)).toBe("4 days ago");
  });

  it("never says a time is in the future", () => {
    expect(ago(-5_000)).toBe("just now");
  });
});

describe("longDate", () => {
  it("writes a saved day out in full, and leaves anything else alone", () => {
    expect(longDate("2026-11-12")).toBe("November 12, 2026");
    expect(longDate(new Date("2026-11-13T23:30:00Z"))).toBe("November 13, 2026");
    expect(longDate("soon")).toBe("soon");
  });
});

describe("countWord", () => {
  it("spells small counts and keeps digits above ten", () => {
    expect(countWord(3)).toBe("three");
    expect(countWord(3, true)).toBe("Three");
    expect(countWord(10)).toBe("ten");
    expect(countWord(29, true)).toBe("29");
  });
});

describe("listWords", () => {
  it("joins with commas and a final and", () => {
    expect(listWords([])).toBe("");
    expect(listWords(["A"])).toBe("A");
    expect(listWords(["A", "B"])).toBe("A and B");
    expect(listWords(["A", "B", "C"])).toBe("A, B and C");
  });
});
