// Registry of lesson replay files (docs/lesson-content.md, "Replays"): fresh situations, checks and card
// pictures for a lesson the player has already finished. Static imports, like ../index.ts. Imported only by
// lib/lessons/replays (server side: the lesson page and tests), so replays never ship in a client bundle.
import quickStart_firstGamePlan from "./quick-start/first-game-plan.json";
import quickStart_gameFlow from "./quick-start/game-flow.json";
import quickStart_gold from "./quick-start/gold.json";
import quickStart_howYouWin from "./quick-start/how-you-win.json";
import quickStart_items from "./quick-start/items.json";
import quickStart_levelOrReroll from "./quick-start/level-or-reroll.json";
import quickStart_positioning from "./quick-start/positioning.json";
import quickStart_shopAndUpgrades from "./quick-start/shop-and-upgrades.json";
import quickStart_traits from "./quick-start/traits.json";
import nextSteps_augments from "./next-steps/augments.json";
import nextSteps_boardTransitions from "./next-steps/board-transitions.json";
import nextSteps_frontlineOrBackline from "./next-steps/frontline-or-backline.json";
import nextSteps_scoutingAndPivoting from "./next-steps/scouting-and-pivoting.json";
import nextSteps_shopOdds from "./next-steps/shop-odds.json";
import nextSteps_starterBoards from "./next-steps/starter-boards.json";
import nextSteps_streaks from "./next-steps/streaks.json";
import nextSteps_tempoAndSlamming from "./next-steps/tempo-and-slamming.json";
import nextSteps_unitClasses from "./next-steps/unit-classes.json";
import nextSteps_whoGetsTheItem from "./next-steps/who-gets-the-item.json";
import decisions_spendOrSave from "./decisions/01-spend-or-save.json";
import decisions_teamStrength from "./decisions/02-team-strength.json";
import decisions_yourOpening from "./decisions/03-your-opening.json";
import decisions_rollDownOrSave from "./decisions/04-roll-down-or-save.json";
import decisions_streakOrStabilise from "./decisions/05-streak-or-stabilise.json";
import decisions_transitionsAndHolders from "./decisions/06-transitions-and-holders.json";
import decisions_itemCalls from "./decisions/07-item-calls.json";
import decisions_contestedBoards from "./decisions/08-contested-boards.json";
import decisions_augmentsInContext from "./decisions/09-augments-in-context.json";
import decisions_lateGameCapOut from "./decisions/10-late-game-cap-out.json";

// Typed as unknown on purpose: lib/lessons/replays validates every file before use.
export const rawReplays: unknown[] = [
  quickStart_firstGamePlan,
  quickStart_gameFlow,
  quickStart_gold,
  quickStart_howYouWin,
  quickStart_items,
  quickStart_levelOrReroll,
  quickStart_positioning,
  quickStart_shopAndUpgrades,
  quickStart_traits,
  nextSteps_augments,
  nextSteps_boardTransitions,
  nextSteps_frontlineOrBackline,
  nextSteps_scoutingAndPivoting,
  nextSteps_shopOdds,
  nextSteps_starterBoards,
  nextSteps_streaks,
  nextSteps_tempoAndSlamming,
  nextSteps_unitClasses,
  nextSteps_whoGetsTheItem,
  decisions_spendOrSave,
  decisions_teamStrength,
  decisions_yourOpening,
  decisions_rollDownOrSave,
  decisions_streakOrStabilise,
  decisions_transitionsAndHolders,
  decisions_itemCalls,
  decisions_contestedBoards,
  decisions_augmentsInContext,
  decisions_lateGameCapOut,
];
