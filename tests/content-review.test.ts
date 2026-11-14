import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PATCH_CALENDAR } from "@/config/patches";
import { currentPatch, currentSetNumber } from "@/lib/sets";
import { comparePatches, reviewStatus, verifiedProblems } from "@/lib/sets/verified";
import { collectContent, needsReview } from "../scripts/lib/content-review.mjs";

const ROOT = path.resolve(__dirname, "..");
const json = (rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), "utf8"));

describe("current set and patch", () => {
  it("comes from data/sets/current.json, and the patch calendar lists that patch", () => {
    const now = currentPatch();
    expect(now.setNumber).toBe(currentSetNumber());
    expect(now.patch).toMatch(new RegExp(`^${now.setNumber}\\.\\d+$`));
    expect(PATCH_CALENDAR.some((p) => p.set === now.setNumber && p.patch === now.patch)).toBe(true);
    expect(now.startsAt).not.toBeNull();
  });
});

describe("last-checked metadata", () => {
  const entries = collectContent(ROOT);

  it("covers every group the review lists", () => {
    const groups = new Set(entries.map((e) => e.group));
    for (const g of ["Lessons", "Replays", "Quiz banks", "Cheat sheet and game data", "Boards"]) expect(groups.has(g), g).toBe(true);
  });

  it("is on every patch-sensitive file, in the shared shape", () => {
    for (const e of entries) expect(e.problems, e.file).toEqual([]);
  });

  it("agrees with the patch and day a file already states", () => {
    const set = currentSetNumber();
    for (const name of ["meta-boards", "meta-comps", "board-notes"]) {
      const file = json(`data/sets/${set}/${name}.json`);
      expect(file._verified.patch, name).toBe(file.patch);
      expect(file._verified.checkedOn, name).toBe(file.checkedOn);
    }
  });

  it("names the same patch in the set notes' source line", () => {
    const notes = json(`data/sets/${currentSetNumber()}/set-notes.json`);
    expect(notes.source).toContain(`patch ${notes._verified.patch}`);
  });

  it("saves the boards' patch set-style, with the client's own number apart", () => {
    const file = json(`data/sets/${currentSetNumber()}/meta-boards.json`);
    expect(file.patch).toMatch(new RegExp(`^${currentSetNumber()}\\.\\d+$`));
    expect(file.clientVersion).toMatch(/^\d+\.\d+$/);
  });
});

describe("verified helpers", () => {
  it("checks the block's shape", () => {
    expect(verifiedProblems({ patch: "18.6", checkedOn: "2026-11-13", scope: "patch" })).toEqual([]);
    expect(verifiedProblems({ patch: null, checkedOn: null, scope: "unverified" })).toEqual([]);
    expect(verifiedProblems({ patch: "16.22.1", checkedOn: "13 Nov", scope: "patch" })).toHaveLength(2);
    expect(verifiedProblems({ patch: "18.6", checkedOn: "2026-11-13", scope: "soon" })).toHaveLength(1);
    expect(verifiedProblems(["18.6"])).toHaveLength(1);
  });

  it("compares patches as numbers", () => {
    expect(comparePatches("18.10", "18.6")).toBeGreaterThan(0);
    expect(comparePatches("18.6", "19.1")).toBeLessThan(0);
    expect(comparePatches("18.6", "18.6")).toBe(0);
  });

  it("flags by scope: patch facts each patch, set facts each set, evergreen never once checked", () => {
    const at = (scope: string, patch: string | null) => ({ patch, checkedOn: patch ? "2026-11-12" : null, scope });
    expect(reviewStatus(at("patch", "18.5"), "18.6")).toBe("stale");
    expect(reviewStatus(at("patch", "18.6"), "18.6")).toBe("current");
    expect(reviewStatus(at("set", "18.1"), "18.6")).toBe("current");
    expect(reviewStatus(at("set", "18.6"), "19.1")).toBe("stale");
    expect(reviewStatus(at("evergreen", "18.1"), "19.1")).toBe("current");
    expect(reviewStatus(at("unverified", null), "18.6")).toBe("unverified");
    expect(reviewStatus(undefined, "18.6")).toBe("unverified");
  });

  it("lists the set notes, checked on an older patch", () => {
    const flagged = needsReview(collectContent(ROOT), currentPatch().patch);
    const notes = json(`data/sets/${currentSetNumber()}/set-notes.json`);
    if (comparePatches(notes._verified.patch, currentPatch().patch) < 0) expect(flagged.some((e: { id: string }) => e.id === "set-notes")).toBe(true);
  });
});

describe("npm run review-content", () => {
  it("runs, names the current patch and exits 0", () => {
    const run = spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/review-after-patch.mjs"], { cwd: ROOT, encoding: "utf8", timeout: 30_000 });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain(`patch ${currentPatch().patch}`);
    expect(run.stdout).toMatch(/To check: \d+ of \d+ files/);
  });
});
