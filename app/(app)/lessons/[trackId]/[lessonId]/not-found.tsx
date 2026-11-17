import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { LESSONS_HREF } from "@/lib/lessons/types";

export default function LessonNotFound() {
  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <PageHeader title="We couldn't find that lesson" intro="The link may be old or mistyped. Your saved progress is still here." />
      <div className="mt-8">
        <Button href={LESSONS_HREF} variant="advance" size="lg" fullWidth className="sm:w-auto">
          See all lessons
        </Button>
      </div>
    </Container>
  );
}
