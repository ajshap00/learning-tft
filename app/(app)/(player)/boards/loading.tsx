import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { tierSections } from "@/lib/boards/filters";
import { ratedBoards } from "@/lib/boards/strength";
import { currentPatch } from "@/lib/sets";

/**
 * The Boards page while it loads: its real title, then placeholders shaped
 * like the page: the intro, the patch line, the labels disclosure, the
 * control bar and count, then the Meta row (as many tiles as the page's,
 * none when it shows none) and the Strong, Playable and Niche sections less
 * the Meta row's boards (the
 * tier word and its line, then square tiles like ./CompCard: the art in its
 * frame, the name, play style, difficulty and the row of unit faces), with
 * about as many tiles as each holds (the saved rated main boards,
 * lib/boards/filters `tierSections`). Static, like the page. At least a
 * screen tall, so the footer never shows above the content while it streams.
 */
export default function BoardsLoading() {
  const data = getRecommendedBoards();
  // The Meta row as the page shows it: this patch's numbers only (./page.tsx). Its boards are left out of their tiers.
  const db = getMetaDatabase();
  const now = currentPatch();
  const metaIds = new Set(data && db && data.patch === now.patch && db.patch === now.patch ? boardsPage(data.boards, db.records).meta : []);
  const meta = metaIds.size;
  const sections = tierSections(ratedBoards(data?.boards ?? []).flatMap((b) => (!b.variantOf && !metaIds.has(b.id) && b.strength !== "unrated" ? [{ tier: b.strength }] : []))).map((s) => s.boards.length);

  return (
    <Container className="min-h-dvh pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Recommended boards" />
      <Skeleton label="Loading the boards">
        <Bone className="mt-3 h-14 max-w-prose sm:h-7" />
        <Bone className="mt-2 h-5 w-48" />
        <Bone className="mt-2 h-7 w-56" />
        <Bone className="mt-8 h-15 rounded-card" />
        <Bone className="mt-3 h-5 w-24" />
        {[...(meta > 0 ? [meta] : []), ...(sections.length > 0 ? sections : [6, 6, 6])].map((n, si) => (
          <div key={si} className={si === 0 ? "mt-7 sm:mt-8" : "mt-10 sm:mt-12"}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Bone className="h-7 w-28" />
              <Bone className="h-5 w-52 max-w-full" />
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: n }, (_, i) => (
                <TileBone key={i} />
              ))}
            </div>
          </div>
        ))}
      </Skeleton>
    </Container>
  );
}

/** One square tile: the art in its frame, then the name, play style, difficulty and unit faces over its lower part. */
function TileBone() {
  return (
    <div className="relative aspect-square overflow-hidden rounded-card bg-surface gloss">
      <Bone className="absolute inset-1 rounded-[calc(var(--radius-card)-0.25rem)] sm:inset-1.5 sm:rounded-[calc(var(--radius-card)-0.375rem)]" />
      <div className="absolute inset-x-1 bottom-1 flex flex-col gap-1.5 rounded-b-[calc(var(--radius-card)-0.25rem)] bg-surface/80 px-1.5 pt-3 pb-2 sm:inset-x-1.5 sm:bottom-1.5 sm:px-3 sm:pb-3">
        <Bone className="h-4 w-4/5 sm:h-5" />
        <Bone className="h-3.5 w-1/2" />
        <Bone className="h-3.5 w-2/5" />
        <div className="mt-0.5 flex gap-1">
          {Array.from({ length: 5 }, (_, i) => (
            <Bone key={i} className="size-5 rounded-full sm:size-7" />
          ))}
        </div>
      </div>
    </div>
  );
}
