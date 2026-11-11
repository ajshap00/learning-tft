import { describe, expect, it } from "vitest";
import { queueLabel, resolveStandardQueueIds, type QueuesFile } from "@/lib/sets/queues";

// Same shape as Data Dragon's tft-queues.json (trimmed).
const queues: QueuesFile = {
  type: "tft-queue-types",
  version: "16.22.1",
  data: {
    "1090": { id: "1090", name: "NORMAL", queueType: "NORMAL_TFT" },
    "1100": { id: "1100", name: "RANKED", queueType: "RANKED_TFT" },
    "1130": { id: "1130", name: "HYPER ROLL", queueType: "RANKED_TFT_TURBO" },
    "1160": { id: "1160", name: "DOUBLE UP", queueType: "RANKED_TFT_DOUBLE_UP" },
    "1170": { id: "1170", name: "FORTUNE'S FAVOR", queueType: "NORMAL_TFT" },
  },
};

describe("resolveStandardQueueIds", () => {
  it("picks queues by name, so special modes sharing a queueType stay out", () => {
    const ids = resolveStandardQueueIds(queues, ["NORMAL", "RANKED"], []);
    expect([...ids].sort()).toEqual([1090, 1100]);
    expect(ids.has(1170)).toBe(false);
  });

  it("adds hand-listed IDs that Data Dragon does not know yet", () => {
    const ids = resolveStandardQueueIds(queues, ["NORMAL", "RANKED"], [1230]);
    expect(ids.has(1230)).toBe(true);
  });
});

describe("queueLabel", () => {
  it("turns Data Dragon names into plain words", () => {
    expect(queueLabel(queues, 1100)).toBe("Ranked");
    expect(queueLabel(queues, 1130)).toBe("Hyper Roll");
    expect(queueLabel(queues, 1170)).toBe("Fortune's Favor");
  });

  it("says 'Other mode' for queues it does not know", () => {
    expect(queueLabel(queues, 1230)).toBe("Other mode");
  });
});
