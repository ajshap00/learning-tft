import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone, Skeleton } from "@/components/ui/Skeleton";

/** The cheat sheet while it loads: its real title, then blocks where the intro, section bar and screen map go. */
export default function CheatSheetLoading() {
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Cheat sheet" />
      <Skeleton label="Loading the cheat sheet…">
        <Bone className="mt-3 h-[12.25rem] max-w-prose sm:h-[5.25rem]" />
        <Bone className="mt-8 h-13 rounded-control" />
        <div className="mt-10">
          <Bone className="h-8 w-48 sm:h-9" />
          <Bone className="mt-2 h-12 max-w-prose" />
          <Bone className="mt-5 aspect-[4/5] rounded-card sm:aspect-video" />
        </div>
      </Skeleton>
    </Container>
  );
}
