import { describe, expect, it } from "vitest";
import {
  currentSetNumber,
  getQueueLabel,
  getSetManifest,
  loadSetFile,
  standardQueueIds,
} from "@/lib/sets";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";

// Checks the files saved by `npm run fetch-set-data`.

describe("saved set data", () => {
  it("points at a downloaded set with a manifest", () => {
    const set = currentSetNumber();
    const manifest = getSetManifest(set);
    expect(manifest.setNumber).toBe(set);
    expect(manifest.dataDragonVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("treats normal and ranked as standard, and special modes as other", () => {
    const ids = standardQueueIds();
    expect(ids.has(1090)).toBe(true);
    expect(ids.has(1100)).toBe(true);
    expect(ids.has(1170)).toBe(false); // shares queueType NORMAL_TFT
    expect(ids.has(1230)).toBe(false); // not in Data Dragon
    expect(getQueueLabel(1100)).toBe("Ranked");
  });

  it("knows every unit, trait and item in the sample match", () => {
    const match = fixture as RiotMatchDto;
    const ids = (file: string) =>
      new Set(
        Object.values(loadSetFile<{ data: Record<string, { id: string }> }>(file).data).map(
          (entry) => entry.id,
        ),
      );
    const units = ids("tft-champion.json");
    const traits = ids("tft-trait.json");
    const items = ids("tft-item.json");
    for (const player of match.info.participants) {
      for (const unit of player.units) {
        expect(units).toContain(unit.character_id);
        for (const item of unit.itemNames ?? []) expect(items).toContain(item);
      }
      for (const trait of player.traits) expect(traits).toContain(trait.name);
    }
  });
});
