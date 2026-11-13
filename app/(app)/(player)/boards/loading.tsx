import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import { getRecommendedBoards } from "@/lib/boards";
import { strengthTiers } from "@/lib/boards/strength";
import { styleGroups } from "@/lib/boards/styles";

/**
 * The Boards page while it loads: its real title, then blocks where the
 * "checked on" line, "How to use this", the play-style chips (two to a row on
 * phones, one bar from tablet width) and the Strong, Playable and Niche
 * (and Not rated yet) sections go, with as many tiles as each section holds. Static, like the page.
 */
export default function BoardsLoading() {
  const data = getRecommendedBoards();
  const boards = data?.boards ?? [];
  const tiers = strengthTiers(boards).map((t) => t.boardIds.length);
  const chips = styleGroups(boards).length + 1;

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" />
      <Skeleton label="Loading the boards…">
        <Bone className="mt-3 h-14 max-w-prose sm:h-7" />
        <Bone className="mt-3 h-5 w-64" />
        <Bone className="mt-6 h-62.5 max-w-prose rounded-card sm:h-47.5" />
        <div className="mt-6 grid grid-cols-2 gap-2 sm:hidden">
          {Array.from({ length: chips }, (_, i) => (
            <Bone key={i} className="h-14" />
          ))}
        </div>
        <Bone className="mt-6 hidden h-14 rounded-card sm:block" />
        {(tiers.length > 0 ? tiers : [6, 6, 6]).map((n, ti) => (
          <div key={ti} className="mt-10">
            <Bone className="h-9 w-56" />
            <Bone className="mt-1.5 h-12 max-w-prose sm:h-6" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: n }, (_, i) => (
                <Bone key={i} className="h-40 rounded-card" />
              ))}
            </div>
          </div>
        ))}
      </Skeleton>
    </Container>
  );
}
