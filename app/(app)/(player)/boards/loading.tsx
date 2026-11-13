import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import { getRecommendedBoards } from "@/lib/boards";
import { strengthTiers } from "@/lib/boards/strength";

/**
 * The Boards page while it loads: its real title, then blocks where the
 * intro and "checked on" lines, the view switch, the control bar and the
 * Strong, Playable, Niche (and Not rated yet) sections go, with as many
 * cards as each section holds. Static, like the page.
 */
export default function BoardsLoading() {
  const data = getRecommendedBoards();
  const tiers = strengthTiers(data?.boards ?? []).map((t) => t.boardIds.length);

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" />
      <Skeleton label="Loading the boards…">
        <Bone className="mt-4 h-20 max-w-prose sm:h-14" />
        <Bone className="mt-2 h-5 w-64" />
        <Bone className="mt-8 h-12 w-52 rounded-full" />
        <Bone className="mt-3 h-15 rounded-card" />
        {(tiers.length > 0 ? tiers : [6, 6, 6]).map((n, ti) => (
          <div key={ti} className="mt-12">
            <Bone className="h-7 w-80 max-w-full" />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: n }, (_, i) => (
                <Bone key={i} className="h-72 rounded-card" />
              ))}
            </div>
          </div>
        ))}
      </Skeleton>
    </Container>
  );
}
