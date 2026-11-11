import { describe, expect, it } from "vitest";
import { MIN_COMPONENTS_PER_SET } from "@/config/rating";
import { currentSetNumber, getSetLookup, getSetManifest } from "@/lib/sets";
import { createSetLookup, dataDragonImageUrl } from "@/lib/sets/lookup";
import type { RiotMatchDto } from "@/lib/riot/types";
import fixture from "./fixtures/match.json";

const match = fixture as RiotMatchDto;

describe("set lookup on the saved set files", () => {
  const set = currentSetNumber();
  const lookup = getSetLookup(set)!;

  it("loads the current set", () => {
    expect(lookup).not.toBeNull();
    expect(lookup.setNumber).toBe(set);
  });

  it("finds enough item components with the ID pattern (fails loudly if a new set renames them)", () => {
    // Data Dragon has no "component" field. If this fails after downloading a
    // new set, update ITEM_COMPONENT_ID_PATTERN in config/rating.ts.
    const found = lookup.componentIds();
    expect(found.length).toBeGreaterThanOrEqual(MIN_COMPONENTS_PER_SET);
    for (const id of found) expect(lookup.item(id)?.name).toBeTruthy();
  });

  it("knows the name, a 1 to 5 cost and a picture for every unit in the sample match", () => {
    const version = getSetManifest(set).dataDragonVersion;
    for (const player of match.info.participants) {
      for (const unit of player.units) {
        const found = lookup.unit(unit.character_id);
        expect(found?.name).toBeTruthy();
        expect(found?.cost).toBeGreaterThanOrEqual(1);
        expect(found?.cost).toBeLessThanOrEqual(5);
        expect(found?.imageUrl).toContain(`/cdn/${version}/img/tft-champion/`);
      }
    }
  });

  it("tells components from finished items in the sample match", () => {
    expect(lookup.item("DA_Component_GiantsBelt")?.isComponent).toBe(true);
    expect(lookup.item("DA_LastWhisper")?.isComponent).toBe(false);
    expect(lookup.item("DA_LastWhisper")?.imageUrl).toMatch(/img\/tft-item\/DA_LastWhisper\.png$/);
  });

  it("returns null for a set that was never downloaded", () => {
    expect(getSetLookup(999)).toBeNull();
    expect(getSetLookup(Number.NaN)).toBeNull();
  });
});

describe("createSetLookup", () => {
  const lookup = createSetLookup({
    setNumber: 1,
    dataDragonVersion: "1.2.3",
    champions: { data: { "path/A": { id: "A", name: "Unit A", cost: 3, image: { full: "a.png", group: "tft-champion" } } } },
    items: {
      data: {
        "path/P": { id: "Set_Component_Part", name: "Part", image: { full: "p.png", group: "tft-item" } },
        "path/F": { id: "Set_Finished", name: "Finished" },
      },
    },
    traits: { data: {} },
  });

  it("indexes by ID, not by the file's keys", () => {
    expect(lookup.unit("A")).toEqual({
      id: "A",
      name: "Unit A",
      cost: 3,
      imageUrl: "https://ddragon.leagueoflegends.com/cdn/1.2.3/img/tft-champion/a.png",
    });
    expect(lookup.unit("path/A")).toBeUndefined();
  });

  it("has no picture address when the file has no image", () => {
    expect(lookup.item("Set_Finished")?.imageUrl).toBeNull();
    expect(dataDragonImageUrl("1.2.3", undefined)).toBeNull();
  });

  it("detects components by ID, even for IDs missing from the file", () => {
    expect(lookup.componentIds()).toEqual(["Set_Component_Part"]);
    expect(lookup.isComponent("Other_Component_Thing")).toBe(true);
    expect(lookup.isComponent("Set_Finished")).toBe(false);
  });
});
