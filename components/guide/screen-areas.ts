import rules from "@/data/rules.json";

/**
 * The parts of the game screen a beginner needs to find, for the labelled
 * screen map. Positions describe the computer layout. Static text only: the
 * map explains the screen, it never reads a live game.
 */
export const SCREEN_AREAS = {
  stage: {
    label: "Stage",
    name: "Stage and round",
    text: "Top of the screen. Shows the stage and round (3-5 is stage 3, round 5) and one icon per round of the stage: crossed swords for a fight against a player, other icons for the augment, carousel and monster rounds. Rounds already played show blue for a win and red for a loss, the gold icon is now, and later rounds are gray. The clock shows the seconds left.",
  },
  traits: {
    label: "Traits",
    name: "Your traits",
    text: "In the game it runs down the left edge. Lists the traits on your board and how many more units each one needs to switch on.",
  },
  players: {
    label: "Players",
    name: "Players and health",
    text: `In the game it runs down the right edge. All ${rules.players} players, highest health first, with each one's level in the small badge. Yours is the big one with the gold ring. Press a player to look at their board.`,
  },
  board: {
    label: "Your board",
    name: "Your board",
    text: "The middle. Units placed here fight for you. The big faint numbers at the top count units on the board against units allowed (your level). The front rows meet the enemy first; the back rows are safer.",
  },
  bench: {
    label: "Bench",
    name: "Your bench",
    text: "Under your board. Units here wait and do not fight. Keep spare copies here until they join into an upgrade.",
  },
  items: {
    label: "Items",
    name: "Item parts",
    text: "In the game, a column of squares at the far left edge, beside your traits. Item parts and finished items wait here until you drag one onto a unit.",
  },
  gold: {
    label: "Gold",
    name: "Your gold",
    text: "On the top edge of the shop. How much gold you hold, next to your win or loss streak (the flame).",
  },
  shop: {
    label: "Shop",
    name: "The shop",
    text: `Bottom of the screen. ${rules.shopSize} units to buy each round. Press a unit to buy it; drag a unit back onto the shop to sell it.`,
  },
  level: {
    label: "Level",
    name: "Level and experience",
    text: `In the game it sits left of the shop. Your level and experience (XP), with a button to buy experience (${rules.xpCost} gold) and a button to reroll, which refreshes the shop (${rules.rerollCost} gold).`,
  },
  odds: {
    label: "Shop odds",
    name: "Shop odds",
    text: `In the game, the strip above the shop, beside your level. How often units of each cost (${rules.minUnitCost}-cost to ${rules.maxUnitCost}-cost) show up in the shop at your level. It changes when you level up.`,
  },
} as const;

export type ScreenAreaId = keyof typeof SCREEN_AREAS;

/** The part of the screen each lesson is about, by lesson id (ids are unique across both tracks). */
export const SCREEN_AREA_BY_LESSON: Record<string, ScreenAreaId | undefined> = {
  "how-you-win": "players",
  "game-flow": "stage",
  gold: "gold",
  "shop-and-upgrades": "shop",
  traits: "traits",
  items: "items",
  "level-or-reroll": "level",
  positioning: "board",
  "first-game-plan": "players",
  "shop-odds": "odds",
};
