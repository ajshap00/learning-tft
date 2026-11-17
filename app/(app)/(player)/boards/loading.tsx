import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import { getRecommendedBoards } from "@/lib/boards";
import { tierSections } from "@/lib/boards/filters";
import { ratedBoards } from "@/lib/boards/strength";

/**
 * The Boards page while it loads: its real title, then blocks where the
 * intro, the patch line, the labels disclosure, the count, the control bar and the Strong, Playable
 * and Niche sections go, with about as many cards as each holds (the saved
 * rated main boards, lib/boards/filters `tierSections`). Static, like the page.
 */
export default function BoardsLoading() {
  const data = getRecommendedBoards();
  const sections = tierSections(ratedBoards(data?.boards ?? []).flatMap((b) => (!b.variantOf && b.strength !== "unrated" ? [{ tier: b.strength }] : []))).map((s) => s.boards.length);

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" />
      <Skeleton label="Loading the boards…">
        <Bone className="mt-3 h-14 max-w-prose sm:h-7" />
        <Bone className="mt-2 h-5 w-48" />
        <Bone className="mt-2 h-7 w-56" />
        <Bone className="mt-8 h-6 w-24" />
        <Bone className="mt-3 h-15 rounded-card" />
        {(sections.length > 0 ? sections : [6, 6, 6]).map((n, si) => (
          <div key={si} className="mt-12">
            <Bone className="h-7 w-80 max-w-full" />
            <div className="mt-5 grid grid-cols-1 gap-3 min-[340px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: n }, (_, i) => (
                <Bone key={i} className="aspect-square rounded-card" />
              ))}
            </div>
          </div>
        ))}
      </Skeleton>
    </Container>
  );
}
