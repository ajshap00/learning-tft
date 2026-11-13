// Interactive visuals for the lessons, one per lesson (some shared). Each lets
// the player try the idea (play rounds, drag gold, buy copies, move units)
// with a caption that explains what they see. Numbers come from
// data/rules.json; unit and item pictures come from the current set's data.
// Most are drawn the way the game shows the idea (player list, stage bar,
// level box, trait list, bench, shop card) from components/game and are
// labelled as pictures of the game. Nothing reads a live game.
import { GameScreen } from "@/components/game/GameScreen";
import type { LessonArt } from "@/lib/lessons/art";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { AugmentChoice } from "./visuals/AugmentChoice";
import { BoardStages } from "./visuals/BoardStages";
import { FightReview } from "./visuals/FightReview";
import { GamePlan } from "./visuals/GamePlan";
import { HealthRace } from "./visuals/HealthRace";
import { InterestCalculator } from "./visuals/InterestCalculator";
import { ItemCombine } from "./visuals/ItemCombine";
import { ItemHandout } from "./visuals/ItemHandout";
import { LevelSlots } from "./visuals/LevelSlots";
import { OpeningCheck } from "./visuals/OpeningCheck";
import { Positioning } from "./visuals/Positioning";
import { RoleChart } from "./visuals/RoleChart";
import { ShopOdds } from "./visuals/ShopOdds";
import { SlamOrWait } from "./visuals/SlamOrWait";
import { SpendOrSave } from "./visuals/SpendOrSave";
import { Stage } from "./visuals/Stage";
import { StageTimeline } from "./visuals/StageTimeline";
import { StarterBoards } from "./visuals/StarterBoards";
import { StreakTrack } from "./visuals/StreakTrack";
import { TeamStrength } from "./visuals/TeamStrength";
import { TraitTracker } from "./visuals/TraitTracker";
import { UnitMerge } from "./visuals/UnitMerge";

type LessonVisualProps = {
  visual: string;
  alt: string;
  art: LessonArt;
  /** The look-around picture of the game screen, for lessons about a part of it. */
  screen?: DemoScreen | null;
};

export function LessonVisual({ visual, alt, art, screen }: LessonVisualProps) {
  switch (visual) {
    case "health-bars":
      return <HealthRace alt={alt} pictures={screen?.players.map((p) => p.picture)} />;
    case "stage-timeline":
      return <StageTimeline alt={alt} />;
    case "gold-interest":
      return <InterestCalculator alt={alt} />;
    case "unit-merge":
      return <UnitMerge alt={alt} art={art} />;
    case "trait-tracker":
      return <TraitTracker alt={alt} board={art.boards["trait-tracker"]} />;
    case "item-combine":
      return <ItemCombine alt={alt} builds={art.combine?.builds ?? []} carry={art.combine?.carry ?? null} madeUp={art.combine?.madeUp} />;
    case "level-bar":
      return <LevelSlots alt={alt} levels={art.shopOdds} board={art.boards["level-slots"]} />;
    case "board-rows":
      return <Positioning alt={alt} board={art.boards.positioning} />;
    case "game-plan":
      return <GamePlan alt={alt} />;
    case "shop-odds":
      return <ShopOdds alt={alt} levels={art.shopOdds} />;
    case "role-chart":
      return <RoleChart alt={alt} chart={art.roleChart} />;
    case "starter-boards":
      return <StarterBoards alt={alt} boards={art.recommendedBoards} fallback={art.starterBoards} />;
    case "board-stages":
      return <BoardStages alt={alt} stages={art.boardStages} />;
    case "streak-track":
      return <StreakTrack alt={alt} />;
    case "item-handout":
      return <ItemHandout alt={alt} board={art.boards["item-handout"]} />;
    case "slam-or-wait":
      return <SlamOrWait alt={alt} example={art.slam?.example ?? null} carry={art.slam?.carry ?? null} madeUp={art.slam?.madeUp} />;
    case "fight-review":
      return <FightReview alt={alt} example={art.boards["fight-review"]} spare={art.spare} />;
    case "augment-choice":
      return <AugmentChoice alt={alt} view={art.augments} />;
    case "spend-or-save":
      return <SpendOrSave alt={alt} units={art.spend.units} madeUp={art.spend.madeUp} picture={screen?.players.find((p) => p.you)?.picture} />;
    case "team-strength":
      return <TeamStrength alt={alt} setup={art.tough} tank={art.tank} madeUp={art.tank?.madeUp} />;
    case "opening-check":
      return <OpeningCheck alt={alt} example={art.boards["opening-check"]} parts={art.parts} />;
    case "look-around":
      return screen ? (
        <Stage alt={alt}>
          <GameScreen screen={screen} highlight="players" />
        </Stage>
      ) : (
        <Stage alt={alt}>
          <p className="text-base text-ink-muted">{alt}</p>
        </Stage>
      );
    default:
      return (
        <Stage alt={alt}>
          <p className="text-base text-ink-muted">{alt}</p>
        </Stage>
      );
  }
}
