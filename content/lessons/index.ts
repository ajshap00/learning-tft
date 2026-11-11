// Registry of lesson files. Static imports so it works the same in Vitest,
// server components and client bundles (no fs access at runtime).
// Add a new lesson by importing its JSON file and adding it to the array.
import howYouWin from "./quick-start/01-how-you-win.json";
import gameFlow from "./quick-start/02-game-flow.json";
import gold from "./quick-start/03-gold.json";
import shopAndUpgrades from "./quick-start/04-shop-and-upgrades.json";
import traits from "./quick-start/05-traits.json";
import items from "./quick-start/06-items.json";
import levelOrReroll from "./quick-start/07-level-or-reroll.json";
import positioning from "./quick-start/08-positioning.json";
import firstGamePlan from "./quick-start/09-first-game-plan.json";
import tracks from "./tracks.json";

// Typed as unknown on purpose: lib/lessons validates every file before use.
export const rawLessons: unknown[] = [
  howYouWin,
  gameFlow,
  gold,
  shopAndUpgrades,
  traits,
  items,
  levelOrReroll,
  positioning,
  firstGamePlan,
];

export const rawTracks: unknown = tracks;
