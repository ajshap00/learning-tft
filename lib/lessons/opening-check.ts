/**
 * The "Start strong" picture's logic: a made-up opening and four switches,
 * one per condition on the win-streak checklist. The answer is "Play for
 * wins" or "Save and accept some losses", with the reason and what each
 * choice sets up. Study material for after a game, never live advice.
 */

export type OpeningCheck = {
  /** An item built on a 2-star unit. */
  itemOnUpgrade: boolean;
  /** Several upgraded (2-star) units on the board. */
  upgrades: boolean;
  /** Took an item or combat augment (off: an economy augment). */
  strongAugment: boolean;
  /** Scouted the next opponents, and they look beatable. */
  scouted: boolean;
};

export type OpeningPlan = "play-for-wins" | "save";

export const CHECK_ORDER: readonly (keyof OpeningCheck)[] = ["itemOnUpgrade", "upgrades", "strongAugment", "scouted"];

export const CHECK_WORDS: Record<keyof OpeningCheck, string> = {
  itemOnUpgrade: "An item on a 2-star unit",
  upgrades: "Some upgrades",
  strongAugment: "An item or combat augment",
  scouted: "Next opponents look beatable",
};

export const PLAN_WORDS: Record<OpeningPlan, string> = {
  "play-for-wins": "Play for wins",
  save: "Save and accept some losses",
};

/** What each plan sets up, and what it costs. */
export const PLAN_SETS_UP: Record<OpeningPlan, { gives: string; costs: string }> = {
  "play-for-wins": {
    gives: "Streak gold, health kept, and damage dealt to everyone you beat.",
    costs: "You keep spending gold to stay ahead.",
  },
  save: {
    gives: "Streak gold, interest, and earlier carousel picks for better parts.",
    costs: "Health. You must be strong by stage 4, because far behind there's no reliable way back.",
  },
};

export type OpeningVerdict = { plan: OpeningPlan; reason: string; met: number };

/**
 * Play for wins when at least three conditions hold and one of them is the
 * scouting: you can't plan to beat opponents you haven't looked at, and they
 * may be stronger. Otherwise save, because half-trying gives mixed results,
 * which pay least.
 */
export function openingVerdict(c: OpeningCheck): OpeningVerdict {
  const met = CHECK_ORDER.filter((k) => c[k]).length;
  if (c.scouted && met >= 3) {
    return {
      plan: "play-for-wins",
      met,
      reason:
        met === 4
          ? "Every box is ticked: your board is strong now and the next fights look winnable, so keep spending to win them."
          : "Most boxes are ticked, including the scouting, so your board can win the next fights. Spend enough to keep winning.",
    };
  }
  if (met >= 3) {
    return {
      plan: "save",
      met,
      reason: "Your board looks good, but you haven't checked the next opponents. Scout first, because a win streak you can't keep pays little.",
    };
  }
  if (met === 2) {
    return {
      plan: "save",
      met,
      reason:
        "You're halfway, which tends to give mixed results, and mixed results pay least. Save for now, and play for wins once more boxes are ticked, scouting included.",
    };
  }
  return {
    plan: "save",
    met,
    reason: "Few boxes are ticked, so your board isn't ready to win yet. Take the streak gold and earlier carousel picks, and plan to be strong by stage 4.",
  };
}

/** How many units the made-up opening board shows (a stage 2 board). */
export const OPENING_UNITS = 4;

export type OpeningPiece<U> = { unit: U; row: number; col: number; stars: 1 | 2; holdsItem: boolean };

/**
 * The made-up opening board: up to OPENING_UNITS units, melee in the front
 * row and ranged in the back, carry (the first ranged unit) first. With
 * upgrades, three units are 2-star; with only the item switch on, just the
 * unit holding the item is. The item goes on the carry when there is one.
 */
export function openingBoard<U extends { ranged: boolean }>(units: readonly U[], c: OpeningCheck): OpeningPiece<U>[] {
  const picked = units.slice(0, OPENING_UNITS);
  const carry = picked.find((u) => u.ranged) ?? picked[0];
  const ordered = carry ? [carry, ...picked.filter((u) => u !== carry)] : [];
  const front = ordered.filter((u) => !u.ranged);
  const back = ordered.filter((u) => u.ranged);
  const place = (list: U[], row: number) => list.map((unit, i) => ({ unit, row, col: 2 + i }));
  const placed = [...place(front, 0), ...place(back, 3)];
  return placed.map((p) => {
    const rank = ordered.indexOf(p.unit);
    const holdsItem = c.itemOnUpgrade && p.unit === carry;
    const stars: 1 | 2 = c.upgrades ? (rank < 3 ? 2 : 1) : holdsItem ? 2 : 1;
    return { ...p, stars, holdsItem };
  });
}
