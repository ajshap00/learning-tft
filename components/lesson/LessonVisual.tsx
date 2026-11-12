// Interactive visuals for the quick-start lessons, one per lesson. Each lets
// the player try the idea (play rounds, drag gold, buy copies, move units)
// with a caption that explains what they see. Numbers come from
// data/rules.json; unit and item pictures come from the current set's data.
// Nothing reads a live game, and nothing resembles the game client.
import type { LessonArt } from "@/lib/lessons/art";
import { GamePlan } from "./visuals/GamePlan";
import { HealthRace } from "./visuals/HealthRace";
import { InterestCalculator } from "./visuals/InterestCalculator";
import { ItemCombine } from "./visuals/ItemCombine";
import { LevelSlots } from "./visuals/LevelSlots";
import { Positioning } from "./visuals/Positioning";
import { Stage } from "./visuals/Stage";
import { StageTimeline } from "./visuals/StageTimeline";
import { TraitTracker } from "./visuals/TraitTracker";
import { UnitMerge } from "./visuals/UnitMerge";

type LessonVisualProps = {
  visual: string;
  alt: string;
  art: LessonArt;
};

export function LessonVisual({ visual, alt, art }: LessonVisualProps) {
  switch (visual) {
    case "health-bars":
      return <HealthRace alt={alt} />;
    case "stage-timeline":
      return <StageTimeline alt={alt} />;
    case "gold-interest":
      return <InterestCalculator alt={alt} />;
    case "unit-merge":
      return <UnitMerge alt={alt} art={art} />;
    case "trait-tracker":
      return <TraitTracker alt={alt} />;
    case "item-combine":
      return <ItemCombine alt={alt} art={art} />;
    case "level-bar":
      return <LevelSlots alt={alt} />;
    case "board-rows":
      return <Positioning alt={alt} art={art} />;
    case "game-plan":
      return <GamePlan alt={alt} />;
    default:
      return (
        <Stage alt={alt}>
          <p className="text-base text-ink-muted">{alt}</p>
        </Stage>
      );
  }
}
