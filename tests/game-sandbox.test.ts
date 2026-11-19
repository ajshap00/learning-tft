import { describe, expect, it } from "vitest";
import type { ItemView, TraitView, UnitView } from "@/lib/sets/catalog";
import {
  completesUpgrade,
  activeTraitIds,
  buy,
  buyXp,
  createSandbox,
  giveItem,
  maxLevel,
  move,
  practiceSimplifications,
  reroll,
  rollShop,
  seededRng,
  sell,
  traitCounts,
  xpToNextLevel,
  type SandboxKit,
  type SandboxRules,
} from "@/lib/game/sandbox";

function unit(id: string, cost: number, traits: string[] = [], ranged = false): UnitView {
  return {
    id,
    name: `Unit ${id}`,
    cost,
    portraitUrl: null,
    splashUrl: null,
    traits: traits.map((t) => ({ id: t, name: `Trait ${t}` })),
    ranged,
    mana: null,
    ability: null,
  };
}

function item(id: string, recipe: [ItemView, ItemView] | null = null): ItemView {
  return {
    id,
    name: `Item ${id}`,
    imageUrl: null,
    isComponent: recipe === null,
    recipe: recipe ? [recipe[0], recipe[1]] : null,
    madeFromText: null,
    description: null,
    descriptionFromStandard: false,
  };
}

function trait(id: string, breakpoints: number[]): TraitView {
  return { id, name: `Trait ${id}`, iconUrl: null, breakpoints, summary: "", steps: [], unitIds: [] };
}

const A = unit("A", 1, ["x"]);
const B = unit("B", 2, ["x", "y"], true);
const C = unit("C", 3, ["y"]);
const D = unit("D", 4);
const E = unit("E", 5);
const P1 = item("P1");
const P2 = item("P2");
const P3 = item("P3");
const F12 = item("F12", [P1, P2]);
const F11 = item("F11", [P1, P1]);

const RULES: SandboxRules = {
  rerollCost: 2,
  xpCost: 4,
  xpPerBuy: 4,
  shopSize: 5,
  itemsPerUnit: 3,
  copiesToUpgrade: 3,
  shopOdds: [
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [0.75, 0.25, 0, 0, 0],
    [0.55, 0.3, 0.15, 0, 0],
    [0.4, 0.3, 0.2, 0.1, 0],
    [0, 0, 0, 0, 1],
  ],
};

const KIT: SandboxKit = {
  units: [A, B, C, D, E],
  traits: [trait("x", [2, 4]), trait("y", [2])],
  recipes: [F12, F11],
  components: [P1, P2, P3],
  rules: RULES,
};

const rng = () => seededRng(7);

describe("seeded random source", () => {
  it("repeats for the same seed", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("rollShop", () => {
  it("fills every slot and follows the level's odds", () => {
    const shop = rollShop(KIT, 1, rng());
    expect(shop).toHaveLength(5);
    expect(shop.every((u) => u?.cost === 1)).toBe(true);
    expect(rollShop(KIT, 6, rng()).every((u) => u?.cost === 5)).toBe(true);
  });

  it("is repeatable with a seed", () => {
    expect(rollShop(KIT, 4, seededRng(3)).map((u) => u?.id)).toEqual(rollShop(KIT, 4, seededRng(3)).map((u) => u?.id));
  });

  it("uses practice odds (cheap units only at low levels) when the game's odds are missing", () => {
    const kit = { ...KIT, rules: { ...RULES, shopOdds: null } };
    expect(rollShop(kit, 1, rng()).every((u) => u?.cost === 1)).toBe(true);
    expect(practiceSimplifications(kit.rules)[0]).toMatch(/made up for practice/);
  });
});

describe("buy", () => {
  it("pays the cost and puts the unit in the first free bench slot", () => {
    const s = createSandbox(KIT, { gold: 10, level: 3, shop: [B, A, A, A, A], bench: [{ unit: C }] }, rng());
    const next = buy(s, KIT, 0);
    expect(next.gold).toBe(8);
    expect(next.bench[1]?.unit.id).toBe("B");
    expect(next.shop[0]).toBeNull();
    expect(next.event).toEqual({ ok: true, text: "Bought Unit B for 2 gold." });
    expect(next.counts.bought).toBe(1);
  });

  it("refuses when gold is short, the bench is full or the slot is empty", () => {
    const poor = createSandbox(KIT, { gold: 1, level: 3, shop: [B, null, A, A, A] }, rng());
    expect(buy(poor, KIT, 0).event).toEqual({ ok: false, text: "Unit B costs 2 gold and you have 1. Sell a unit to get gold back." });
    expect(buy(poor, KIT, 0).gold).toBe(1);
    expect(buy(poor, KIT, 1).event?.ok).toBe(false);
    const full = createSandbox(KIT, { gold: 10, level: 3, shop: [A, A, A, A, A], bench: Array.from({ length: 9 }, () => ({ unit: C })) }, rng());
    expect(buy(full, KIT, 0).event?.text).toBe("Your bench is full. Sell a unit or move one onto the board first.");
  });
});

describe("joining copies", () => {
  it("three copies on the bench become one 2-star", () => {
    const s = createSandbox(KIT, { gold: 10, level: 3, shop: [A, B, B, B, B], bench: [{ unit: A }, { unit: C }, { unit: A }] }, rng());
    const next = buy(s, KIT, 0);
    const owned = next.bench.filter((p) => p?.unit.id === "A");
    expect(owned).toHaveLength(1);
    expect(owned[0]?.stars).toBe(2);
    expect(next.bench[0]?.unit.id).toBe("A");
    expect(next.event?.text).toBe("Bought Unit A for 1 gold. Three copies of Unit A joined into a 2-star Unit A.");
    expect(next.counts.upgrades).toBe(1);
  });

  it("stays on the board when a copy was there, keeping at most three items", () => {
    const s = createSandbox(
      KIT,
      {
        gold: 10,
        level: 3,
        shop: [A, B, B, B, B],
        bench: [{ unit: A, items: [P1, P2] }],
        board: [{ unit: A, row: 1, col: 2, items: [P3, F12] }],
      },
      rng(),
    );
    const next = buy(s, KIT, 0);
    expect(next.bench.every((p) => p === null)).toBe(true);
    expect(next.board).toHaveLength(1);
    expect(next.board[0]).toMatchObject({ row: 1, col: 2, stars: 2 });
    expect(next.board[0].items.map((i) => i.id)).toEqual(["P3", "F12", "P1"]);
    expect(next.items.map((i) => i.id)).toEqual(["P2"]);
  });

  it("chains into a 3-star", () => {
    const s = createSandbox(
      KIT,
      { gold: 10, level: 3, shop: [A, B, B, B, B], bench: [{ unit: A, stars: 2 }, { unit: A, stars: 2 }, { unit: A }, { unit: A }] },
      rng(),
    );
    const next = buy(s, KIT, 0);
    const owned = next.bench.filter((p) => p !== null);
    expect(owned).toHaveLength(1);
    expect(owned[0]?.stars).toBe(3);
    expect(next.counts.upgrades).toBe(2);
  });
});

describe("completesUpgrade", () => {
  it("is true when buying one more copy would join copies into a star-up", () => {
    const two = createSandbox(KIT, { gold: 10, level: 3, shop: [A, B, B, B, B], bench: [{ unit: A }, { unit: A }] }, rng());
    expect(completesUpgrade(two, KIT, A.id)).toBe(true);
    expect(completesUpgrade(two, KIT, B.id)).toBe(false);
    const one = createSandbox(KIT, { gold: 10, level: 3, shop: [A, B, B, B, B], bench: [{ unit: A }, { unit: A, stars: 2 }] }, rng());
    expect(completesUpgrade(one, KIT, A.id)).toBe(false);
  });
});

describe("sell", () => {
  it("refunds what the copies cost and returns items to storage", () => {
    const s = createSandbox(KIT, { gold: 0, level: 3, bench: [{ unit: B, stars: 2, items: [P1] }], board: [{ unit: C, row: 0, col: 0 }] }, rng());
    const fromBench = sell(s, KIT, { at: "bench", slot: 0 });
    // A 2-star 2-cost: its copies cost 6, and an upgraded unit above 1-cost sells for 1 less.
    expect(fromBench.gold).toBe(5);
    expect(fromBench.bench[0]).toBeNull();
    expect(fromBench.items.map((i) => i.id)).toEqual(["P1"]);
    expect(fromBench.event?.text).toBe("Sold Unit B for 5 gold. Its items went back to your item storage.");
    const fromBoard = sell(s, KIT, { at: "board", row: 0, col: 0 });
    expect(fromBoard.gold).toBe(3);
    expect(fromBoard.board).toHaveLength(0);
    expect(sell(s, KIT, { at: "bench", slot: 5 }).event?.ok).toBe(false);
  });
});

describe("sell values (data/rules.json upgradedSellLoss, fullSellBackCost)", () => {
  const value = (u: UnitView, stars: number) =>
    sell(createSandbox(KIT, { gold: 0, level: 3, bench: [{ unit: u, stars }] }, rng()), KIT, { at: "bench", slot: 0 }).gold;

  it("a 1-star unit of any cost sells for its cost", () => {
    expect(value(A, 1)).toBe(1);
    expect(value(B, 1)).toBe(2);
    expect(value(C, 1)).toBe(3);
  });

  it("the owner's example: a 2-star 3-cost took 9 gold and sells for 8", () => {
    expect(value(C, 2)).toBe(8);
  });

  it("upgraded 1-cost units sell for the full amount: 2-star for 3, 3-star for 9", () => {
    expect(value(A, 2)).toBe(3);
    expect(value(A, 3)).toBe(9);
  });

  it("a 3-star 2-cost (18 gold of copies) sells for 17", () => {
    expect(value(B, 3)).toBe(17);
  });

  it("matches the owner's full table for every cost and star level", () => {
    const table: Record<number, [number, number, number]> = {
      1: [1, 3, 9],
      2: [2, 5, 17],
      3: [3, 8, 26],
      4: [4, 11, 35],
      5: [5, 14, 44],
    };
    for (const [cost, values] of Object.entries(table)) {
      const u = unit(`T${cost}`, Number(cost));
      values.forEach((gold, i) => expect(value(u, i + 1), `${cost}-cost ${i + 1}-star`).toBe(gold));
    }
  });

  it("selling is no longer listed as a simplification", () => {
    expect(practiceSimplifications(KIT.rules).join(" ")).not.toMatch(/Selling/);
  });
});

describe("reroll", () => {
  it("costs the reroll price and refills the shop", () => {
    const s = createSandbox(KIT, { gold: 3, level: 1, shop: [null, null, null, null, null] }, rng());
    const next = reroll(s, KIT, seededRng(1));
    expect(next.gold).toBe(1);
    expect(next.shop.every((u) => u?.cost === 1)).toBe(true);
    expect(next.counts.rerolls).toBe(1);
    expect(reroll(next, KIT, seededRng(1)).event).toEqual({ ok: false, text: "A reroll costs 2 gold and you have 1." });
  });

  it("shows the setup's fixed reroll shops in order, rolls their empty slots, then rolls as usual", () => {
    const s = createSandbox(KIT, { gold: 10, level: 1, shop: [null, null, null, null, null], rerollShops: [[null, E], [D]] }, rng());
    const first = reroll(s, KIT, seededRng(1));
    expect(first.shop[1]).toBe(E);
    expect(first.shop.filter((_u, i) => i !== 1).every((u) => u?.cost === 1)).toBe(true);
    const second = reroll(first, KIT, seededRng(1));
    expect(second.shop[0]).toBe(D);
    // Past the list: the same draw as a round with no list.
    const third = reroll(second, KIT, seededRng(7));
    const plain = reroll({ ...second, rerollShops: [] }, KIT, seededRng(7));
    expect(third.shop).toEqual(plain.shop);
  });

  it("without fixed shops, rerolls exactly as before", () => {
    const a = createSandbox(KIT, { gold: 10, level: 3 }, seededRng(4));
    const b = createSandbox(KIT, { gold: 10, level: 3, rerollShops: [] }, seededRng(4));
    expect(a.shop).toEqual(b.shop);
    expect(reroll(a, KIT, seededRng(9)).shop).toEqual(reroll(b, KIT, seededRng(9)).shop);
    expect(reroll(a, KIT, seededRng(9)).shop).toEqual(rollShop(KIT, 3, seededRng(9)));
  });
});

describe("buyXp", () => {
  it("follows the real experience table from data/rules.json", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => xpToNextLevel(l))).toEqual([2, 2, 6, 10, 20, 36, 56, 68, 68]);
    expect(xpToNextLevel(10)).toBe(0);
  });

  it("adds experience and levels up at the real threshold, carrying the rest over", () => {
    const s = createSandbox(KIT, { gold: 20, level: 3, xp: 0 }, rng());
    const once = buyXp(s, KIT);
    expect(once).toMatchObject({ gold: 16, level: 3, xp: 4 });
    expect(once.event?.text).toBe("Bought 4 experience for 4 gold: 4 of 6 toward level 4.");
    const twice = buyXp(once, KIT);
    expect(twice).toMatchObject({ gold: 12, level: 4, xp: 2 });
    expect(twice.event?.text).toBe("Bought 4 experience for 4 gold. Level up. You are level 4, so 4 units can fight.");
    expect(twice.counts.levelUps).toBe(1);
  });

  it("refuses when gold is short or at the highest level", () => {
    expect(buyXp(createSandbox(KIT, { gold: 3, level: 3 }, rng()), KIT).event?.ok).toBe(false);
    const top = createSandbox(KIT, { gold: 20, level: maxLevel(RULES) }, rng());
    expect(buyXp(top, KIT).event).toEqual({ ok: false, text: "You are at level 6, the highest level." });
  });

  it("never goes above the game's top level, even when the files hold an extra odds row", () => {
    const rows = Array.from({ length: 11 }, () => [1, 0, 0, 0, 0]);
    expect(maxLevel({ ...RULES, shopOdds: rows })).toBe(10);
    expect(maxLevel({ ...RULES, shopOdds: null })).toBe(9);
  });
});

describe("move", () => {
  const start = () =>
    createSandbox(KIT, { gold: 0, level: 2, bench: [{ unit: A }, { unit: B }, { unit: C }], board: [{ unit: D, row: 0, col: 3 }] }, rng());

  it("moves a unit from the bench onto the board", () => {
    const next = move(start(), { at: "bench", slot: 0 }, { at: "board", row: 3, col: 0 });
    expect(next.bench[0]).toBeNull();
    expect(next.board.find((p) => p.unit.id === "A")).toMatchObject({ row: 3, col: 0 });
    expect(next.event?.text).toBe("Moved Unit A onto the board. It will fight.");
  });

  it("refuses to field more units than the level allows", () => {
    const one = move(start(), { at: "bench", slot: 0 }, { at: "board", row: 3, col: 0 });
    const two = move(one, { at: "bench", slot: 1 }, { at: "board", row: 3, col: 1 });
    expect(two.event).toEqual({ ok: false, text: "Your level is 2, so only 2 units can fight. Buy experience to field more." });
    expect(two.board).toHaveLength(2);
  });

  it("swaps when the target is taken, even at the level limit", () => {
    const one = move(start(), { at: "bench", slot: 0 }, { at: "board", row: 3, col: 0 });
    const swapped = move(one, { at: "bench", slot: 1 }, { at: "board", row: 0, col: 3 });
    expect(swapped.board.find((p) => p.row === 0 && p.col === 3)?.unit.id).toBe("B");
    expect(swapped.bench[1]?.unit.id).toBe("D");
    expect(swapped.event?.text).toBe("Swapped Unit B and Unit D.");
  });

  it("moves back to the bench and across the board", () => {
    const back = move(start(), { at: "board", row: 0, col: 3 }, { at: "bench", slot: 5 });
    expect(back.board).toHaveLength(0);
    expect(back.bench[5]?.unit.id).toBe("D");
    const across = move(start(), { at: "board", row: 0, col: 3 }, { at: "board", row: 3, col: 6 });
    expect(across.board[0]).toMatchObject({ row: 3, col: 6 });
    expect(move(start(), { at: "board", row: 0, col: 3 }, { at: "board", row: 4, col: 0 }).event?.ok).toBe(false);
    expect(move(start(), { at: "bench", slot: 7 }, { at: "bench", slot: 0 }).event?.ok).toBe(false);
  });
});

describe("giveItem", () => {
  const start = () => createSandbox(KIT, { gold: 0, level: 3, board: [{ unit: B, row: 3, col: 0 }], items: [P1, P2, P3, F11] }, rng());
  const carry = { at: "board", row: 3, col: 0 } as const;

  it("gives a part, and a second part makes the finished item", () => {
    const one = giveItem(start(), KIT, 0, carry);
    expect(one.board[0].items.map((i) => i.id)).toEqual(["P1"]);
    expect(one.items.map((i) => i.id)).toEqual(["P2", "P3", "F11"]);
    expect(one.event?.text).toBe("Gave Item P1 to Unit B. Give it a second component to make a finished item.");
    const two = giveItem(one, KIT, 0, carry);
    expect(two.board[0].items.map((i) => i.id)).toEqual(["F12"]);
    expect(two.event?.text).toBe("Item P1 and Item P2 became Item F12 on Unit B.");
    expect(two.counts.itemsMade).toBe(1);
  });

  it("keeps parts with no recipe apart and stops at the item limit", () => {
    let s = giveItem(start(), KIT, 2, carry); // P3
    s = giveItem(s, KIT, s.items.findIndex((i) => i.id === "F11"), carry);
    s = giveItem(s, KIT, 0, carry); // P1: no recipe with P3
    expect(s.board[0].items.map((i) => i.id)).toEqual(["P3", "F11", "P1"]);
    const full = giveItem(s, KIT, 0, carry); // P2 joins the held P1
    expect(full.board[0].items.map((i) => i.id)).toEqual(["P3", "F11", "F12"]);
    const refused = giveItem(createSandbox(KIT, { gold: 0, level: 3, board: [{ unit: B, row: 3, col: 0, items: [F11, F11, F12] }], items: [P3] }, rng()), KIT, 0, carry);
    expect(refused.event).toEqual({ ok: false, text: "Unit B already holds 3 items, the most a unit can hold." });
  });

  it("explains that items go on a unit", () => {
    expect(giveItem(start(), KIT, 0, { at: "bench", slot: 0 }).event?.text).toBe("Items go on a unit. There is no unit on bench slot 1.");
  });
});

describe("traits", () => {
  it("counts each different unit on the board once, bench ignored", () => {
    const s = createSandbox(
      KIT,
      { gold: 0, level: 5, board: [{ unit: A, row: 0, col: 0 }, { unit: A, row: 0, col: 1 }, { unit: B, row: 3, col: 0 }], bench: [{ unit: C }] },
      rng(),
    );
    expect(traitCounts(s).get("x")).toBe(2);
    expect(traitCounts(s).get("y")).toBe(1);
    expect(activeTraitIds(s, KIT)).toEqual(["x"]);
  });
});
