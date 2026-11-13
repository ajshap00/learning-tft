import { describe, expect, it } from "vitest";
import { COMPANION_ASSET_BASE, COMPANION_LOCAL_BASE, companionPicture, ownCompanionId, tacticianPictures } from "@/lib/player/companion";

const raw = {
  info: {
    participants: [
      { puuid: "other", companion: { content_ID: "other-id" } },
      { puuid: "me", companion: { content_ID: "my-id", item_ID: 1 } },
    ],
  },
};

const file = {
  companions: {
    "my-id": { name: "Little One", icon: "assets/loadouts/companions/tooltip_little_tier1.png" },
    "saved-id": { name: "Saved One", icon: "assets/loadouts/companions/Tooltip_Saved_Tier2.png", local: true },
    "odd-id": { name: "Odd", icon: "characters/elsewhere.png" },
    "sneaky-id": { name: "Sneaky", icon: "assets/loadouts/companions/../../secret.png" },
  },
};

describe("ownCompanionId", () => {
  it("reads only the player's own participant", () => {
    expect(ownCompanionId(raw, "me")).toBe("my-id");
    expect(ownCompanionId(raw, "nobody")).toBeNull();
  });

  it("copes with missing or odd data", () => {
    expect(ownCompanionId(null, "me")).toBeNull();
    expect(ownCompanionId({ info: {} }, "me")).toBeNull();
    expect(ownCompanionId({ info: { participants: [{ puuid: "me" }] } }, "me")).toBeNull();
    expect(ownCompanionId(raw, "")).toBeNull();
  });
});

describe("companionPicture", () => {
  it("builds the picture address from the saved path", () => {
    expect(companionPicture("my-id", file)).toEqual({
      name: "Little One",
      imageUrl: `${COMPANION_ASSET_BASE}assets/loadouts/companions/tooltip_little_tier1.png`,
    });
  });

  it("uses the site's saved copy when the picture was downloaded", () => {
    expect(companionPicture("saved-id", file)).toEqual({ name: "Saved One", imageUrl: `${COMPANION_LOCAL_BASE}tooltip_saved_tier2.webp` });
    expect(COMPANION_LOCAL_BASE).toBe("/companions/");
  });

  it("returns null when unknown or outside the companions folder", () => {
    expect(companionPicture("missing", file)).toBeNull();
    expect(companionPicture(null, file)).toBeNull();
    expect(companionPicture("my-id", null)).toBeNull();
    expect(companionPicture("odd-id", file)).toBeNull();
    expect(companionPicture("sneaky-id", file)).toBeNull();
    const sneakySaved = { companions: { s: { name: "S", icon: "assets/loadouts/companions/../x.png", local: true } } };
    expect(companionPicture("s", sneakySaved)).toBeNull();
  });
});

describe("tacticianPictures", () => {
  const many = {
    companions: {
      a1: { name: "A one", icon: "assets/loadouts/companions/tooltip_alpha_one_tier1.png" },
      a2: { name: "A two", icon: "assets/loadouts/companions/tooltip_alpha_two_tier1.png" },
      bad: { name: "Bad", icon: "characters/elsewhere.png" },
      b1: { name: "B one", icon: "assets/loadouts/companions/tooltip_beta_one_tier1.png" },
      c1: { name: "C one", icon: "assets/loadouts/companions/tooltip_gamma_one_tier1.png", local: true },
    },
  };

  it("takes the first usable pictures, one per kind of tactician, in file order", () => {
    expect(tacticianPictures(many, 2).map((p) => p.name)).toEqual(["A one", "B one"]);
    expect(tacticianPictures(many, 8).map((p) => p.name)).toEqual(["A one", "B one", "C one"]);
    expect(tacticianPictures(many, 1)[0].imageUrl).toBe(`${COMPANION_ASSET_BASE}assets/loadouts/companions/tooltip_alpha_one_tier1.png`);
    expect(tacticianPictures(many, 8)[2].imageUrl).toBe("/companions/tooltip_gamma_one_tier1.webp");
  });

  it("gives nothing without a file", () => {
    expect(tacticianPictures(null, 8)).toEqual([]);
  });
});
