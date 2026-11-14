import { describe, expect, it } from "vitest";
import {
  REPLAY_KEY,
  finishReplay,
  loadReplayStore,
  nextReplay,
  openReplay,
  parseReplayStore,
  pickReplay,
  replayDecision,
  replayedLine,
  saveReplayStore,
  type ReplayStore,
} from "@/lib/lessons/replay-store";

const IDS = ["r1", "r2", "r3"];

describe("picking a replay", () => {
  it("takes the first replay never picked, in order", () => {
    expect(pickReplay({ seen: {}, done: 0 }, IDS)).toBe("r1");
    expect(pickReplay({ seen: { r1: 5 }, done: 0 }, IDS)).toBe("r2");
    expect(pickReplay({ seen: { r1: 5, r2: 6 }, done: 0 }, IDS)).toBe("r3");
  });

  it("when every replay was picked, takes the one picked longest ago", () => {
    expect(pickReplay({ seen: { r1: 30, r2: 10, r3: 20 }, done: 0 }, IDS)).toBe("r2");
  });

  it("passes over the replay just left when another exists", () => {
    expect(pickReplay({ seen: { r1: 1, r2: 2, r3: 3 }, done: 0 }, IDS, "r1")).toBe("r2");
    expect(pickReplay({ seen: { r1: 1 }, done: 0 }, ["r1"], "r1")).toBe("r1");
    expect(pickReplay({ seen: {}, done: 0 }, [])).toBeUndefined();
  });
});

describe("opening, leaving and finishing replays", () => {
  it("opening picks once and keeps the pick for a refresh", () => {
    const first = openReplay({}, "gold", IDS, 100);
    expect(first.replayId).toBe("r1");
    expect(first.store.gold).toEqual({ current: "r1", seen: { r1: 100 }, done: 0 });
    const again = openReplay(first.store, "gold", IDS, 200);
    expect(again.replayId).toBe("r1");
    expect(again.store).toBe(first.store);
  });

  it("a stored replay that no longer exists is replaced", () => {
    const store: ReplayStore = { gold: { current: "gone", seen: { gone: 1 }, done: 0 } };
    expect(openReplay(store, "gold", IDS, 5).replayId).toBe("r1");
  });

  it("finishing counts as practice and the next visit gets a different replay", () => {
    let store = openReplay({}, "gold", IDS, 100).store;
    store = finishReplay(store, "gold", "r1", 150);
    expect(store.gold).toEqual({ seen: { r1: 100 }, done: 1, lastDone: 150 });
    const next = openReplay(store, "gold", IDS, 200);
    expect(next.replayId).toBe("r2");
  });

  it("rotates through every replay, then starts again with the one seen longest ago", () => {
    let store: ReplayStore = {};
    const order: (string | undefined)[] = [];
    for (let t = 1; t <= 5; t++) {
      const open = openReplay(store, "gold", IDS, t * 10);
      order.push(open.replayId);
      store = finishReplay(open.store, "gold", open.replayId!, t * 10 + 5);
    }
    expect(order).toEqual(["r1", "r2", "r3", "r1", "r2"]);
    expect(store.gold.done).toBe(5);
  });

  it("'Try another situation' leaves the open replay for another, without counting it as finished", () => {
    const open = openReplay({}, "gold", IDS, 1);
    const other = nextReplay(open.store, "gold", IDS, 2);
    expect(other.replayId).toBe("r2");
    expect(other.store.gold).toEqual({ current: "r2", seen: { r1: 1, r2: 2 }, done: 0 });
    const third = nextReplay(other.store, "gold", IDS, 3);
    expect(third.replayId).toBe("r3");
    expect(nextReplay(third.store, "gold", IDS, 4).replayId).toBe("r1");
  });

  it("keeps each lesson apart", () => {
    const a = openReplay({}, "gold", IDS, 1).store;
    const b = openReplay(a, "items", IDS, 2).store;
    expect(Object.keys(b).sort()).toEqual(["gold", "items"]);
    expect(finishReplay(b, "items", "r1", 3).gold).toEqual(a.gold);
  });
});

describe("stored replays", () => {
  it("drops anything malformed", () => {
    expect(parseReplayStore(null)).toEqual({});
    expect(parseReplayStore("not json")).toEqual({});
    expect(parseReplayStore("[1,2]")).toEqual({});
    expect(parseReplayStore(JSON.stringify({ gold: { current: 4, seen: { r1: "x", r2: 7 }, done: -2 }, bad: 3 }))).toEqual({ gold: { seen: { r2: 7 }, done: 0 } });
  });

  it("round-trips through storage, and never throws when storage does", () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const store = openReplay({}, "gold", IDS, 9).store;
    expect(saveReplayStore(storage, store)).toBe(true);
    expect(data.has(REPLAY_KEY)).toBe(true);
    expect(loadReplayStore(storage)).toEqual(store);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(loadReplayStore(broken)).toEqual({});
    expect(saveReplayStore(broken, store)).toBe(false);
    expect(loadReplayStore(null)).toEqual({});
  });

  it("says how often a lesson was replayed", () => {
    expect(replayedLine(0)).toBeUndefined();
    expect(replayedLine(1)).toBe("Replayed once");
    expect(replayedLine(3)).toBe("Replayed 3 times");
  });
});

describe("replayDecision", () => {
  const signedIn = { status: "signed-in", userId: "u1" } as const;
  const base = { hydrated: true, completedHere: false, account: { status: "unknown" } as const, syncedFor: null, timedOut: false };

  it("waits for hydration", () => {
    expect(replayDecision({ ...base, hydrated: false, completedHere: true, account: { status: "guest" } })).toBe("wait");
  });

  it("chooses at once when the lesson is finished here or the visitor is a guest", () => {
    expect(replayDecision({ ...base, completedHere: true })).toBe("now");
    expect(replayDecision({ ...base, completedHere: true, account: signedIn })).toBe("now");
    expect(replayDecision({ ...base, account: { status: "guest" } })).toBe("now");
  });

  it("keeps the lesson on show while the account is not known yet", () => {
    expect(replayDecision(base)).toBe("wait");
  });

  it("holds a signed-in visit until that user's progress sync settles, or the wait runs out", () => {
    expect(replayDecision({ ...base, account: signedIn })).toBe("hold");
    expect(replayDecision({ ...base, account: signedIn, syncedFor: "someone-else" })).toBe("hold");
    expect(replayDecision({ ...base, account: signedIn, syncedFor: "u1" })).toBe("now");
    expect(replayDecision({ ...base, account: signedIn, timedOut: true })).toBe("now");
  });
});
