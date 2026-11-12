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
    text: "Top of the screen. Shows which round you are in and what comes next: a fight against a player, a monster round or the carousel.",
  },
  traits: {
    label: "Traits",
    name: "Your traits",
    text: "Left edge. Lists the traits on your board and how many more units each one needs to switch on.",
  },
  players: {
    label: "Players",
    name: "Players and health",
    text: `Right edge. All ${rules.players} players with their health. Press a player to look at their board.`,
  },
  board: {
    label: "Your board",
    name: "Your board",
    text: "The middle. Units placed here fight for you. The front rows meet the enemy first; the back rows are safer.",
  },
  bench: {
    label: "Bench",
    name: "Your bench",
    text: "Under your board. Units here wait and do not fight. Keep spare copies here until they join into an upgrade.",
  },
  items: {
    label: "Items",
    name: "Item parts",
    text: "On the left, under your traits. Item parts and finished items wait here until you drag one onto a unit.",
  },
  gold: {
    label: "Gold",
    name: "Your gold",
    text: "Just above the shop. How much gold you hold, next to your win or loss streak.",
  },
  shop: {
    label: "Shop",
    name: "The shop",
    text: `Bottom of the screen. ${rules.shopSize} units to buy each round. Press a unit to buy it; drag a unit back onto the shop to sell it.`,
  },
  level: {
    label: "Level",
    name: "Level and experience",
    text: `Left of the shop. Your level, with a button to buy experience (${rules.xpCost} gold) and a button to refresh the shop (${rules.rerollCost} gold).`,
  },
} as const;

export type ScreenAreaId = keyof typeof SCREEN_AREAS;

/** The part of the screen each quick-start lesson is about, by lesson id. */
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
};
