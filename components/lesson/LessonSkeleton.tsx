import { Container } from "@/components/ui/Container";
import { Bone, Skeleton } from "@/components/ui/Skeleton";

/**
 * A lesson while it loads, laid out like the real page (LessonContent): the
 * lessons row, the numbered title with its two lines, the steps bar, the card
 * menu and the first card, at the same sizes and gaps (measured at 390 and
 * 1440 wide), so the lesson drops into place.
 */
export function LessonSkeleton() {
  return (
    <Container className="pt-1 pb-12 sm:pt-2 sm:pb-16">
      <Skeleton label="Loading the lesson…">
        <div className="flex items-center justify-between gap-3">
          <Bone className="h-12 w-36" />
          <Bone className="h-12 w-40 lg:w-96" />
        </div>
        <div className="mt-2 mb-4 sm:mt-3 sm:mb-5">
          <Bone className="h-[4.5rem] w-4/5 max-w-xl sm:h-[2.625rem]" />
          <Bone className="mt-1.5 h-[3.125rem] w-full max-w-prose sm:h-6" />
          <Bone className="mt-1 h-12 w-3/4 max-w-3xl sm:h-6" />
        </div>
        <Bone className="h-[3.75rem] rounded-card" />
        <Bone className="mt-5 h-14 rounded-card" />
        <Bone className="mt-5 h-80 rounded-card" />
      </Skeleton>
    </Container>
  );
}
