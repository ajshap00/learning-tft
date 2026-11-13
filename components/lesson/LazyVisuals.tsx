"use client";

// One lazily loaded component per lesson visual, so a lesson downloads only
// the picture it shows. The server's LessonVisual picks the visual and its
// props; importing the visuals straight into that server file would put all
// of them in every lesson's bundle. The page is still rendered on the server
// (no `ssr: false`), so the first view never waits for the code; the
// placeholder, sized like the picture it stands for, shows only when moving
// between lessons in the browser before that lesson's picture has loaded.
import dynamic from "next/dynamic";

function reserve(height: string) {
  return function VisualPlaceholder() {
    return (
      <div aria-hidden="true" className={`rounded-card bg-surface shadow-lift ${height}`}>
        <span className="sr-only">Loading the picture…</span>
      </div>
    );
  };
}

export const AugmentChoice = dynamic(() => import("./visuals/AugmentChoice").then((m) => m.AugmentChoice), {
  loading: reserve("min-h-[937px] lg:min-h-[787px]"),
});
export const BoardStages = dynamic(() => import("./visuals/BoardStages").then((m) => m.BoardStages), {
  loading: reserve("min-h-[600px] lg:min-h-[642px]"),
});
export const FightReview = dynamic(() => import("./visuals/FightReview").then((m) => m.FightReview), {
  loading: reserve("min-h-[755px] lg:min-h-[741px]"),
});
export const GamePlan = dynamic(() => import("./visuals/GamePlan").then((m) => m.GamePlan), {
  loading: reserve("min-h-[446px] lg:min-h-[386px]"),
});
export const HealthRace = dynamic(() => import("./visuals/HealthRace").then((m) => m.HealthRace), {
  loading: reserve("min-h-[804px] lg:min-h-[755px]"),
});
export const InterestCalculator = dynamic(() => import("./visuals/InterestCalculator").then((m) => m.InterestCalculator), {
  loading: reserve("min-h-[442px] lg:min-h-[458px]"),
});
export const ItemCombine = dynamic(() => import("./visuals/ItemCombine").then((m) => m.ItemCombine), {
  loading: reserve("min-h-[502px] lg:min-h-[483px]"),
});
export const ItemHandout = dynamic(() => import("./visuals/ItemHandout").then((m) => m.ItemHandout), {
  loading: reserve("min-h-[1234px] lg:min-h-[936px]"),
});
export const LevelSlots = dynamic(() => import("./visuals/LevelSlots").then((m) => m.LevelSlots), {
  loading: reserve("min-h-[700px] lg:min-h-[745px]"),
});
export const LookAround = dynamic(() => import("./visuals/LookAround").then((m) => m.LookAround), {
  loading: reserve("min-h-[1428px] lg:min-h-[1168px]"),
});
export const OpeningCheck = dynamic(() => import("./visuals/OpeningCheck").then((m) => m.OpeningCheck), {
  loading: reserve("min-h-[1293px] lg:min-h-[1018px]"),
});
export const Positioning = dynamic(() => import("./visuals/Positioning").then((m) => m.Positioning), {
  loading: reserve("min-h-[415px] lg:min-h-[488px]"),
});
export const RoleChart = dynamic(() => import("./visuals/RoleChart").then((m) => m.RoleChart), {
  loading: reserve("min-h-[1383px] lg:min-h-[1057px]"),
});
export const ShopOdds = dynamic(() => import("./visuals/ShopOdds").then((m) => m.ShopOdds), {
  loading: reserve("min-h-[635px] lg:min-h-[667px]"),
});
export const SlamOrWait = dynamic(() => import("./visuals/SlamOrWait").then((m) => m.SlamOrWait), {
  loading: reserve("min-h-[513px] lg:min-h-[454px]"),
});
export const SpendOrSave = dynamic(() => import("./visuals/SpendOrSave").then((m) => m.SpendOrSave), {
  loading: reserve("min-h-[1061px] lg:min-h-[843px]"),
});
export const StageTimeline = dynamic(() => import("./visuals/StageTimeline").then((m) => m.StageTimeline), {
  loading: reserve("min-h-[576px] lg:min-h-[512px]"),
});
export const StarterBoards = dynamic(() => import("./visuals/StarterBoards").then((m) => m.StarterBoards), {
  loading: reserve("min-h-[1283px] lg:min-h-[1112px]"),
});
export const StreakTrack = dynamic(() => import("./visuals/StreakTrack").then((m) => m.StreakTrack), {
  loading: reserve("min-h-[513px] lg:min-h-[523px]"),
});
export const TeamStrength = dynamic(() => import("./visuals/TeamStrength").then((m) => m.TeamStrength), {
  loading: reserve("min-h-[1062px] lg:min-h-[848px]"),
});
export const TraitTracker = dynamic(() => import("./visuals/TraitTracker").then((m) => m.TraitTracker), {
  loading: reserve("min-h-[665px] lg:min-h-[461px]"),
});
export const UnitMerge = dynamic(() => import("./visuals/UnitMerge").then((m) => m.UnitMerge), {
  loading: reserve("min-h-[519px] lg:min-h-[507px]"),
});
