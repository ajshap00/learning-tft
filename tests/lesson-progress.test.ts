import { describe, expect, it } from "vitest";
import {
  PROGRESS_KEY,
  clearProgress,
  emptyProgress,
  firstTrySentence,
  firstUncompletedLessonId,
  forgetLessons,
  loadProgress,
  parseProgress,
  recordResult,
  saveProgress,
  serializeProgress,
  summarize,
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

  it("round-trips through serializeProgress", () => {
    const progress = recordResult(recordResult(emptyProgress(), "a", true), "b", false);
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });
});

describe("recordResult", () => {
  it("adds a lesson without changing the input", () => {
    const start = emptyProgress();
    const next = recordResult(start, "a", false);
    expect(next.completed.a).toEqual({ firstTryCorrect: false });
    expect(start.completed).toEqual({});
  });

  it("keeps the first result when a lesson is answered again", () => {
    const once = recordResult(emptyProgress(), "a", false);
    expect(recordResult(once, "a", true).completed.a.firstTryCorrect).toBe(false);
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
