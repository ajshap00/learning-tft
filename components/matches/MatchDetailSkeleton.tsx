import { Bone, Skeleton } from "@/components/ui/Skeleton";

/** One game's page while it loads: the scoreboard strip, then the test paper beside the lobby (stacked on narrow screens). Used by the page's fallback and its loading.tsx. */
export function MatchDetailSkeleton() {
  return (
    <Skeleton label="Loading this game…" className="mt-6">
      <Bone className="h-24 rounded-card" />
      <div className="mt-6 grid items-start gap-x-8 gap-y-10 xl:grid-cols-[27rem_minmax(0,1fr)]">
        <Bone className="mx-auto h-[36rem] w-full max-w-3xl rounded-card xl:max-w-none" />
        <div>
          <Bone className="h-9 w-56 rounded-full" />
          <Bone className="mt-6 h-36 rounded-card" />
          <Bone className="mt-2 h-36 rounded-card" />
          <Bone className="mt-2 h-36 rounded-card" />
        </div>
      </div>
    </Skeleton>
  );
}
