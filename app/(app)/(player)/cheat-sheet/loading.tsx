import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";

/**
 * The cheat sheet while it loads: its real title, then placeholders shaped
 * like the page's top: the intro, the search and section bar, then Item
 * recipes (heading and set chip, intro, the lesson link, the picker card with
 * its search box, component tiles and finished-item rows) and the start of
 * Units (heading and a grid of unit cards). At least a screen tall, so the
 * footer never shows above the content while it streams.
 */
export default function CheatSheetLoading() {
  return (
    <Container className="min-h-dvh pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Cheat sheet" />
      <Skeleton label="Loading the cheat sheet">
        <Bone className="mt-3 h-22 max-w-prose sm:h-15" />
        <Bone className="mt-8 h-13 rounded-control" />

        <div className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <Bone className="h-8 w-44 sm:h-9" />
            <Bone className="h-7 w-28 rounded-full" />
          </div>
          <Bone className="mt-3 h-28 max-w-prose sm:h-15" />
          <Bone className="mt-4 h-5 w-52" />
          <div className="mt-5 rounded-card bg-surface p-2 shadow-card sm:p-4">
            <Bone className="h-11 sm:ml-auto sm:w-72" />
            <Bone className="mt-3 h-4 w-36" />
            <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
              {Array.from({ length: 10 }, (_, i) => (
                <Bone key={i} className="h-[4.5rem] rounded-card sm:h-[5.5rem]" />
              ))}
            </div>
            <Bone className="mt-6 h-5 w-64 max-w-full" />
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Bone key={i} className="h-14 rounded-card" />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-16">
          <Bone className="h-8 w-28 sm:h-9" />
          <Bone className="mt-3 h-12 max-w-prose" />
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => (
              <Bone key={i} className="aspect-[4/5] rounded-card" />
            ))}
          </div>
        </div>
      </Skeleton>
    </Container>
  );
}
