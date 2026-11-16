import { getLevelling } from "@/lib/levelling";

/**
 * The "Start strong" picture's logic: a recommended board's opening (its
 * guide's early units, lib/boards/examples) and four made-up switches,
 * one per condition on the win-streak checklist. The answer is "Play for
 * wins" or "Save gold, play your strongest board", with the reason and what each
 * choice sets up. Study material for after a game, never live advice.
 */

export type OpeningCheck = {
  /** An item built on a 2-star unit. */
  itemOnUpgrade: boolean;
  /** Several upgraded (2-star) units on the board. */
  upgrades: boolean;
  /**
   * Won the fights so far with units to spare. Not the augment kind: a healthy,
   * early opening takes the economy card either way (lib/lessons/augment-choice
   * `fitOf`, Advanced 9), so the augment never decides whether to play for wins.
   */
  clearWins: boolean;
  /** Scouted the next opponents, and they look beatable. */
  scouted: boolean;
};

export type OpeningPlan = "play-for-wins" | "save";

export const CHECK_ORDER: readonly (keyof OpeningCheck)[] = ["itemOnUpgrade", "upgrades", "clearWins", "scouted"];

export const CHECK_WORDS: Record<keyof OpeningCheck, string> = {
  itemOnUpgrade: "An item on a 2-star unit",
  upgrades: "Some upgrades",
  clearWins: "Clear wins so far",
  scouted: "Next opponents look beatable",
};

export const PLAN_WORDS: Record<OpeningPlan, string> = {
  "play-for-wins": "Play for wins",
  save: "Save gold, play your strongest board",
};

/** When a saved-up board spends (docs/rules/spending.md rules 3 and 5): the loss-streak level 8 round, and a 3-cost reroll board's roll. */
const levelling = getLevelling();
const SPEND_ROUND = levelling.normal.find((row) => row.level === 8)?.losing;
const REROLL3_ROLL = levelling.reroll.find((row) => row.cost === 3)?.rollAt;

/** What each plan sets up, and what it costs. */
export const PLAN_SETS_UP: Record<OpeningPlan, { gives: string; costs: string }> = {
  "play-for-wins": {
    gives: "Streak gold, health kept and damage dealt to everyone you beat.",
    costs: "A little gold on upgrades that keep you ahead, while the rest still goes toward your levels.",
  },
  save: {
    gives: "Streak gold, interest and earlier carousel picks.",
    costs: `Health. Plan to spend around ${SPEND_ROUND} (a board that stays at a low level spends at its own level: in stage 3 on 1-cost or 2-cost units, at ${REROLL3_ROLL} on 3-cost units), or earlier if your health drops, because once you fall far behind there's no reliable way back.`,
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
          ? "Every box is ticked: your board is strong now and the next fights look winnable, so play for wins with your strongest board. If the streak grows long, a roll or two for a pair you'll keep can help hold it; keep saving toward your levels."
          : "Most boxes are ticked, including the scouting, so your board can win the next fights. Play your strongest board and keep saving toward your levels.",
    };
  }
  if (met >= 3) {
    return {
      plan: "save",
      met,
      reason: "Your board looks good, but you haven't checked the next opponents. Play your strongest board and keep saving, and scout before you spend on a streak, because a win streak you can't keep pays little.",
    };
  }
  if (met === 2) {
    return {
      plan: "save",
      met,
      reason:
        "You're halfway, which tends to give mixed results, and mixed results pay least. Save gold for now while you play your strongest board, and play for wins once more boxes are ticked, scouting included.",
    };
  }
  return {
    plan: "save",
    met,
    reason: "Few boxes are ticked, so your board isn't ready to win yet. Play your strongest board anyway, save gold, take any streak gold and earlier carousel picks, and plan to be strong by stage 4.",
  };
}

export type OpeningPiece<U> = { unit: U; row: number; col: number; stars: 1 | 2; holdsItem: boolean };

/**
 * The opening board: the guide's early units on their spaces, in fill order
 * (lib/boards/example-steps `earlyOrder`). With upgrades, the first three are
 * 2-star; with only the item switch on, just the unit holding the item is.
 * The item goes on the guide's item holder (`holderId`), else the first
 * ranged unit, else the first unit.
 */
export function openingBoard<U extends { id: string; ranged: boolean }>(
  pieces: readonly { unit: U; row: number; col: number }[],
  holderId: string | null,
  c: OpeningCheck,
): OpeningPiece<U>[] {
  const carry = pieces.find((p) => p.unit.id === holderId) ?? pieces.find((p) => p.unit.ranged) ?? pieces[0];
  return pieces.map((p, rank) => {
    const holdsItem = c.itemOnUpgrade && p === carry;
    const stars: 1 | 2 = c.upgrades ? (rank < 3 ? 2 : 1) : holdsItem ? 2 : 1;
    return { unit: p.unit, row: p.row, col: p.col, stars, holdsItem };
  });
}
