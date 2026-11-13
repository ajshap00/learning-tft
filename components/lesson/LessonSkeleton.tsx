import { Container } from "@/components/ui/Container";
import { Bone, Skeleton } from "@/components/ui/Skeleton";

/**
 * A lesson while it loads, laid out like the real page (LessonContent): the
 * lessons row, the numbered title with its two lines, the steps bar and the
 * first step, at the same sizes and gaps, so the lesson drops into place.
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
          <Bone className="h-9 w-4/5 max-w-xl sm:h-10" />
          <Bone className="mt-2.5 h-6 w-full max-w-prose" />
          <Bone className="mt-2 h-5 w-3/4 max-w-3xl" />
        </div>
        <Bone className="h-[4.25rem] rounded-card" />
        <Bone className="mt-5 h-80 rounded-card sm:mt-6" />
      </Skeleton>
    </Container>
  );
}
