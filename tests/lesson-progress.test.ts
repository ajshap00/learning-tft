import { describe, expect, it } from "vitest";
import {
  PROGRESS_KEY,
  clearProgress,
  emptyProgress,
  firstTrySentence,
  firstUncompletedLessonId,
  forgetLessons,
  isTrackFinished,
  loadProgress,
  mergeProgress,
  parseProgress,
  recordResult,
  saveProgress,
  serializeProgress,
  summarize,
  type Progress,
  type StorageLike,
} from "@/lib/lessons/progress";

const IDS = ["a", "b", "c", "d"];

function memoryStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

const brokenStorage: StorageLike = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("parseProgress", () => {
  it("returns empty progress for missing, malformed or foreign data", () => {
    for (const raw of [null, undefined, "", "not json", "[]", "42", '{"version":2,"completed":{}}']) {
      expect(parseProgress(raw)).toEqual(emptyProgress());
    }
  });

  it("keeps valid entries and drops bad ones", () => {
    const raw = JSON.stringify({
      version: 1,
      completed: { a: { firstTryCorrect: true }, b: { firstTryCorrect: "yes" }, c: null },
    });
    expect(parseProgress(raw)).toEqual({ version: 1, completed: { a: { firstTryCorrect: true } } });
  });

  it("reads entries with and without a time, and drops a bad time", () => {
    const raw = JSON.stringify({
      version: 1,
      completed: { a: { firstTryCorrect: true, at: 1000 }, b: { firstTryCorrect: false }, c: { firstTryCorrect: true, at: "soon" } },
    });
    const p = parseProgress(raw);
    expect(p.completed).toEqual({ a: { firstTryCorrect: true, at: 1000 }, b: { firstTryCorrect: false }, c: { firstTryCorrect: true } });
    expect("at" in p.completed.b).toBe(false);
    expect("at" in p.completed.c).toBe(false);
  });

  it("round-trips through serializeProgress", () => {
    const progress = recordResult(recordResult(emptyProgress(), "a", true), "b", false);
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });
});

describe("recordResult", () => {
  it("adds a lesson without changing the input", () => {
    const start = emptyProgress();
    const next = recordResult(start, "a", false, 5000);
    expect(next.completed.a).toEqual({ firstTryCorrect: false, at: 5000 });
    expect(start.completed).toEqual({});
  });

  it("stamps the current time when none is given", () => {
    const before = Date.now();
    const at = recordResult(emptyProgress(), "a", true).completed.a.at!;
    expect(at).toBeGreaterThanOrEqual(before);
    expect(at).toBeLessThanOrEqual(Date.now());
  });

  it("keeps the first result and its time when a lesson is answered again", () => {
    const once = recordResult(emptyProgress(), "a", false, 1000);
    const again = recordResult(once, "a", true, 2000);
    expect(again).toBe(once);
    expect(again.completed.a).toEqual({ firstTryCorrect: false, at: 1000 });
  });
});

describe("mergeProgress", () => {
  const progress = (completed: Progress["completed"]): Progress => ({ version: 1, completed });

  it("is the union of lessons done on either side", () => {
    const server = progress({ a: { firstTryCorrect: true, at: 10 } });
    const device = progress({ b: { firstTryCorrect: false, at: 20 }, c: { firstTryCorrect: true } });
    expect(mergeProgress(server, device).completed).toEqual({
      a: { firstTryCorrect: true, at: 10 },
      b: { firstTryCorrect: false, at: 20 },
      c: { firstTryCorrect: true },
    });
  });

  it("keeps the earlier result when a lesson is done on both sides", () => {
    const server = progress({ a: { firstTryCorrect: true, at: 300 }, b: { firstTryCorrect: false, at: 100 } });
    const device = progress({ a: { firstTryCorrect: false, at: 200 }, b: { firstTryCorrect: true, at: 400 } });
    const merged = mergeProgress(server, device);
    expect(merged.completed.a).toEqual({ firstTryCorrect: false, at: 200 });
    expect(merged.completed.b).toEqual({ firstTryCorrect: false, at: 100 });
  });

  it("the server copy wins when either side has no time, or on a tie", () => {
    const server = progress({ a: { firstTryCorrect: true }, b: { firstTryCorrect: true, at: 500 }, c: { firstTryCorrect: true, at: 7 } });
    const device = progress({ a: { firstTryCorrect: false, at: 1 }, b: { firstTryCorrect: false }, c: { firstTryCorrect: false, at: 7 } });
    const merged = mergeProgress(server, device);
    expect(merged.completed.a).toEqual({ firstTryCorrect: true });
    expect(merged.completed.b).toEqual({ firstTryCorrect: true, at: 500 });
    expect(merged.completed.c).toEqual({ firstTryCorrect: true, at: 7 });
  });

  it("leaves both inputs untouched", () => {
    const server = progress({ a: { firstTryCorrect: true, at: 300 } });
    const device = progress({ a: { firstTryCorrect: false, at: 200 }, b: { firstTryCorrect: true } });
    const copies = [structuredClone(server), structuredClone(device)];
    const merged = mergeProgress(server, device);
    expect([server, device]).toEqual(copies);
    merged.completed.a.firstTryCorrect = true;
    expect(device.completed.a.firstTryCorrect).toBe(false);
  });
});

describe("resume", () => {
  it("starts at the first lesson with no progress", () => {
    expect(firstUncompletedLessonId(emptyProgress(), IDS)).toBe("a");
  });

  it("returns the first gap in order, even if later lessons are done", () => {
    let p = recordResult(emptyProgress(), "a", true);
    p = recordResult(p, "c", true);
    expect(firstUncompletedLessonId(p, IDS)).toBe("b");
  });

  it("returns undefined when every lesson is done", () => {
    const p = IDS.reduce((acc, id) => recordResult(acc, id, true), emptyProgress());
    expect(firstUncompletedLessonId(p, IDS)).toBeUndefined();
  });
});

describe("summary", () => {
  it("counts only the given lessons", () => {
    let p = recordResult(emptyProgress(), "a", true);
    p = recordResult(p, "b", false);
    p = recordResult(p, "old-lesson", true);
    expect(summarize(p, IDS)).toEqual({ total: 4, completed: 2, firstTryCorrect: 1 });
  });

  it("phrases the result kindly and never mentions zero", () => {
    expect(firstTrySentence({ total: 8, completed: 8, firstTryCorrect: 6 })).toBe(
      "You got 6 of 8 right on the first try, and found the rest on a second look.",
    );
    expect(firstTrySentence({ total: 8, completed: 8, firstTryCorrect: 8 })).toBe(
      "You got all 8 checks right on the first try.",
    );
    const none = firstTrySentence({ total: 8, completed: 8, firstTryCorrect: 0 })!;
    expect(none).not.toMatch(/\b0\b|wrong|failed|bad/i);
    expect(firstTrySentence({ total: 8, completed: 0, firstTryCorrect: 0 })).toBeUndefined();
  });
});

describe("finish page: finished or not yet", () => {
  const finished = (p: Progress, ids: readonly string[] = IDS) => isTrackFinished(summarize(p, ids));

  it("is not finished with no lessons done", () => {
    expect(finished(emptyProgress())).toBe(false);
  });

  it("is not finished with some lessons done, and counts them", () => {
    const p = recordResult(recordResult(emptyProgress(), "a", true), "c", false);
    expect(finished(p)).toBe(false);
    expect(summarize(p, IDS).completed).toBe(2);
  });

  it("is finished only once every lesson of the track is done", () => {
    const p = IDS.reduce((acc, id) => recordResult(acc, id, true), emptyProgress());
    expect(finished(p)).toBe(true);
  });

  it("ignores lessons from other tracks or old ids", () => {
    let p = recordResult(emptyProgress(), "other-track-1", true);
    p = recordResult(p, "old-lesson", true);
    expect(finished(p, ["a"])).toBe(false);
  });

  it("is not finished again after the track is started again", () => {
    const p = IDS.reduce((acc, id) => recordResult(acc, id, true), emptyProgress());
    expect(finished(forgetLessons(p, IDS))).toBe(false);
  });

  it("never counts an empty lesson list as finished", () => {
    expect(finished(emptyProgress(), [])).toBe(false);
  });
});

describe("storage wrappers", () => {
  it("saves, loads and clears under one key", () => {
    const storage = memoryStorage();
    const p = recordResult(emptyProgress(), "a", true);
    expect(saveProgress(storage, p)).toBe(true);
    expect(Object.keys(storage.data)).toEqual([PROGRESS_KEY]);
    expect(loadProgress(storage)).toEqual(p);
    expect(clearProgress(storage)).toBe(true);
    expect(loadProgress(storage)).toEqual(emptyProgress());
  });

  it("never throws when storage is missing or blocked", () => {
    const p = recordResult(emptyProgress(), "a", true);
    for (const storage of [null, undefined, brokenStorage]) {
      expect(loadProgress(storage)).toEqual(emptyProgress());
      expect(saveProgress(storage, p)).toBe(false);
      expect(clearProgress(storage)).toBe(false);
    }
  });
});

describe("forgetLessons and stored progress from before checks became a list", () => {
  it("forgets only the given lessons", () => {
    let p = recordResult(emptyProgress(), "a", true);
    p = recordResult(p, "b", false);
    const next = forgetLessons(p, ["b", "zz"]);
    expect(Object.keys(next.completed)).toEqual(["a"]);
    expect(Object.keys(p.completed)).toEqual(["a", "b"]);
  });

  it("a lesson done with the old single check stays done", () => {
    const old = JSON.stringify({ version: 1, completed: { gold: { firstTryCorrect: true } } });
    const p = parseProgress(old);
    expect(p.completed.gold).toEqual({ firstTryCorrect: true });
    expect(recordResult(p, "gold", false)).toBe(p);
  });
});
