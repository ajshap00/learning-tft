import Link from "next/link";
import { ArrowLeftIcon } from "@/components/lesson/icons";
import { MatchDetailSkeleton } from "@/components/matches/MatchDetailSkeleton";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";

/** Shown at once when a game is opened from the list, laid out like the page (back link, title, then the game). */
export default function MatchDetailLoading() {
  return (
    <Container className="pt-4 pb-14 sm:pt-6 sm:pb-20">
      <Link
        href="/matches#games"
        className="inline-flex min-h-12 items-center gap-2 rounded-control px-1 font-bold text-ink-muted no-underline hover:text-ink"
      >
        <ArrowLeftIcon size={20} />
        My progress
      </Link>
      <PageHeader title="Game details" className="mt-2" />
      <MatchDetailSkeleton />
    </Container>
  );
}
