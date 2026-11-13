import { Bone, Skeleton } from "@/components/ui/Skeleton";

/** One game's page while it loads: the scoreboard strip, then the test paper. Used by the page's fallback and its loading.tsx. */
export function MatchDetailSkeleton() {
  return (
    <Skeleton label="Loading this game…" className="mt-3">
      <Bone className="h-24 rounded-card" />
      <Bone className="mt-6 h-[36rem] rounded-card" />
    </Skeleton>
  );
}
