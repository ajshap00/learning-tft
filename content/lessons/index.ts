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
import starterBoards from "./next-steps/01-starter-boards.json";
import boardTransitions from "./next-steps/02-board-transitions.json";
import streaks from "./next-steps/03-streaks.json";
import tempoAndSlamming from "./next-steps/04-tempo-and-slamming.json";
import unitClasses from "./next-steps/05-unit-classes.json";
import whoGetsTheItem from "./next-steps/06-who-gets-the-item.json";
import frontlineOrBackline from "./next-steps/07-frontline-or-backline.json";
import shopOdds from "./next-steps/08-shop-odds.json";
import augments from "./next-steps/09-augments.json";
import scoutingAndPivoting from "./next-steps/10-scouting-and-pivoting.json";
import spendOrSave from "./decisions/01-spend-or-save.json";
import teamStrength from "./decisions/02-team-strength.json";
import yourOpening from "./decisions/03-your-opening.json";
import rollDownOrSave from "./decisions/04-roll-down-or-save.json";
import streakOrStabilise from "./decisions/05-streak-or-stabilise.json";
import transitionsAndHolders from "./decisions/06-transitions-and-holders.json";
import itemCalls from "./decisions/07-item-calls.json";
import contestedBoards from "./decisions/08-contested-boards.json";
import augmentsInContext from "./decisions/09-augments-in-context.json";
import lateGameCapOut from "./decisions/10-late-game-cap-out.json";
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
  starterBoards,
  boardTransitions,
  streaks,
  tempoAndSlamming,
  unitClasses,
  whoGetsTheItem,
  frontlineOrBackline,
  shopOdds,
  augments,
  scoutingAndPivoting,
  spendOrSave,
  teamStrength,
  yourOpening,
  rollDownOrSave,
  streakOrStabilise,
  transitionsAndHolders,
  itemCalls,
  contestedBoards,
  augmentsInContext,
  lateGameCapOut,
];

export const rawTracks: unknown = tracks;
