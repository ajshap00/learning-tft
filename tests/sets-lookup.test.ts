import { describe, expect, it } from "vitest";
import { MIN_COMPONENTS_PER_SET } from "@/config/rating";
import { currentSetNumber, getSetLookup, getSetManifest } from "@/lib/sets";
import { augmentText, createSetLookup, dataDragonImageUrl, tidyName } from "@/lib/sets/lookup";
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
      traits: [],
      range: null,
      mana: null,
      ability: null,
      iconUrl: null,
      role: null,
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

describe("set details (unit traits, trait breakpoints, item recipes)", () => {
  const lookup = createSetLookup({
    setNumber: 99,
    dataDragonVersion: "1.2.3",
    champions: {
      data: {
        a: { id: "A", name: "Unit A", cost: 3 },
        b: { id: "B", name: "Unit B", cost: 1 },
        old: { id: "Old", name: "Other set", cost: 2 },
      },
    },
    items: {
      data: {
        p: { id: "Set_Component_P", name: "Part P" },
        q: { id: "Set_Component_Q", name: "Part Q" },
        f: { id: "Set_Finished", name: "Finished" },
        g: { id: "Old_Finished", name: "From other parts" },
      },
    },
    traits: { data: { t: { id: "T", name: "Trait T" }, u: { id: "U", name: "Unique" } } },
    details: {
      units: { A: { traits: ["T"] }, B: { traits: ["T", "U"] } },
      traits: { T: { breakpoints: [2, 4] } },
      recipes: { Set_Finished: ["Set_Component_P", "Set_Component_Q"], Old_Finished: ["Plain_A", "Plain_B"] },
    },
  });

  it("gives units their traits and lists this set's units cheapest first", () => {
    expect(lookup.unit("B")?.traits).toEqual(["T", "U"]);
    expect(lookup.setUnits().map((u) => u.id)).toEqual(["B", "A"]);
  });

  it("carries ability text, mana and a portrait address when the details have them", () => {
    const rich = createSetLookup({
      setNumber: 7,
      dataDragonVersion: "1.2.3",
      champions: { data: { a: { id: "A", name: "Unit A", cost: 3 } } },
      items: { data: {} },
      traits: { data: { t: { id: "T", name: "Trait T" } } },
      details: {
        units: { A: { traits: ["T"], range: 4, mana: 60, ability: { name: "Zap", text: "Deal magic damage." }, icon: true } },
        traits: { T: { breakpoints: [2], summary: "Hits harder.", steps: [{ units: 2, text: "10% more" }] } },
        recipes: {},
      },
    });
    expect(rich.unit("A")).toMatchObject({ mana: 60, ability: { name: "Zap" }, iconUrl: "/sets/7/units/A.png", range: 4 });
    expect(rich.trait("T")).toMatchObject({ summary: "Hits harder.", steps: [{ units: 2, text: "10% more" }] });
  });

  it("lists traits that have breakpoints", () => {
    expect(lookup.trait("T")?.breakpoints).toEqual([2, 4]);
    expect(lookup.setTraits().map((t) => t.id)).toEqual(["T"]);
  });

  it("keeps only recipes made from this set's components", () => {
    expect(lookup.item("Set_Finished")?.recipe).toEqual(["Set_Component_P", "Set_Component_Q"]);
    expect(lookup.item("Old_Finished")?.recipe).toBeNull();
    expect(lookup.recipes().map((r) => [r.item.id, r.parts.map((p) => p.name)])).toEqual([
      ["Set_Finished", ["Part P", "Part Q"]],
    ]);
  });

  it("the saved current set has every pair of components as a recipe", () => {
    const real = getSetLookup(currentSetNumber())!;
    const parts = real.componentIds().length;
    expect(real.recipes().length).toBe((parts * (parts + 1)) / 2);
    expect(real.setUnits().length).toBeGreaterThan(40);
    expect(real.setTraits().length).toBeGreaterThan(10);
  });
});

describe("tidyName", () => {
  it("writes short joining words in lower case, as the game's standard items do", () => {
    expect(tidyName("Tear Of The Goddess")).toBe("Tear of the Goddess");
    expect(tidyName("Hand Of Justice")).toBe("Hand of Justice");
    expect(tidyName("Talisman Of Ascension")).toBe("Talisman of Ascension");
  });

  it("keeps the first word, a word after a colon and every other name as it is", () => {
    expect(tidyName("On The Edge")).toBe("On the Edge");
    expect(tidyName("4-cost: The Mighty Mech")).toBe("4-cost: The Mighty Mech");
    expect(tidyName("The Tears of My Enemies")).toBe("The Tears of My Enemies");
    expect(tidyName("Kog'Maw")).toBe("Kog'Maw");
    expect(tidyName("B.F. Sword")).toBe("B.F. Sword");
  });

  it("is applied to item, trait and unit names the lookup gives", () => {
    const lookup = createSetLookup({
      setNumber: 9,
      dataDragonVersion: "1.0.0",
      champions: { data: { a: { id: "U", name: "Lord Of The Deep" } } },
      items: { data: { t: { id: "Set_Component_Tear", name: "Tear Of The Goddess" } } },
      traits: { data: { e: { id: "T", name: "On The Edge" } } },
    });
    expect(lookup.item("Set_Component_Tear")?.name).toBe("Tear of the Goddess");
    expect(lookup.trait("T")?.name).toBe("On the Edge");
    expect(lookup.unit("U")?.name).toBe("Lord of the Deep");
  });
});

describe("augments", () => {
  const empty = { data: {} };
  const lookup = createSetLookup({
    setNumber: 99,
    dataDragonVersion: "1.2.3",
    champions: empty,
    items: empty,
    traits: empty,
    augments: {
      data: {
        a: { id: "Aug_A", name: "Bright Idea", description: "Gain 2 gold.", image: { full: "A.png", group: "tft-augment" } },
        c: { id: "Aug_C", name: "No Picture", description: "Gain 1 gold.<br><br><rules>Some Cup Championship, 2022</rules>", image: { full: "Missing-T2.png", group: "tft-augment" } },
      },
    },
    details: {
      units: {},
      traits: {},
      recipes: {},
      augments: {
        Aug_A: { name: "Bright Idea", icon: null, tier: 3, text: "Gain @Gold@ gold." },
        Aug_B: { name: "Plain One", icon: null },
        Aug_C: { name: "No Picture", icon: "assets/maps/tft/icons/augments/hexcore/missing-t2.png", tier: 2 },
      },
    },
  });

  it("resolves a saved augment with its Data Dragon picture, filled-in text and tier", () => {
    expect(lookup.augment("Aug_A")).toEqual({ id: "Aug_A", name: "Bright Idea", imageUrl: dataDragonImageUrl("1.2.3", { full: "A.png", group: "tft-augment" }), tier: "prismatic", description: "Gain 2 gold." });
    expect(lookup.augment("Aug_B")).toMatchObject({ name: "Plain One", imageUrl: null, tier: null, description: null });
    expect(lookup.augment("Nope")).toBeUndefined();
  });

  it("drops the game's stand-in picture and cleans the text's markup", () => {
    expect(lookup.augment("Aug_C")).toMatchObject({ imageUrl: null, description: "Gain 1 gold." });
  });

  it("turns game text into plain lines: breaks kept, live counters, credits and tags gone", () => {
    expect(augmentText("Allies gain 15 Armor.<br><br><tftitemrules>Gizmos & Gadgets Championship, 2022</tftitemrules>")).toBe("Allies gain 15 Armor.");
    expect(augmentText("Open an armory and choose one of  3 traits.<br><br><dim>Traits on your board are more likely.</dim>")).toBe(
      "Open an armory and choose one of 3 traits.\nTraits on your board are more likely.",
    );
    expect(augmentText("Gain <TFTKeyword>Shred</TFTKeyword> now.<br/>Then&nbsp;more.<br><rules>Precision: crits.</rules>")).toBe("Gain Shred now.\nThen more.\nPrecision: crits.");
    expect(augmentText("Win 4 fights (Wins: <placeholder>), then gain 6% more. (Total: <placeholder>%)<br><br>Reward: <placeholder>")).toBe(
      "Win 4 fights, then gain 6% more.",
    );
    expect(augmentText("Gain a 2-cost.<br><br><rules>Champion: 0</rules>")).toBe("Gain a 2-cost.");
    expect(augmentText("Gain a 3-cost now. <placeholder><br>Total Payouts: <placeholder> Gold<br>")).toBe("Gain a 3-cost now.");
    expect(augmentText("Bonus: <placeholder>% %i:scaleAD%<br>Gain 1% %i:scaleAP% each round.")).toBe("Gain 1% each round.");
    expect(augmentText("")).toBe("");
  });

  it("the current set has augments with names and tiers", () => {
    const real = getSetLookup(currentSetNumber())!;
    const known = real.augment("DA_SpeedyDoubleKill");
    if (!known) return;
    expect(known.name).toBe("Speedy Double Kill");
    expect(known.imageUrl).toMatch(/^https:\/\/ddragon\.leagueoflegends\.com\/cdn\/.+\/img\/tft-augment\//);
    expect(known.tier).toBe("gold");
  });
});
