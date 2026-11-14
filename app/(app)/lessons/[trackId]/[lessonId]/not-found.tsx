import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LESSONS_HREF } from "@/lib/lessons/types";

export default function LessonNotFound() {
  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <h1 className="text-3xl sm:text-4xl">We couldn&apos;t find that lesson</h1>
      <p className="mt-4 text-ink-muted">
        The link may be old or mistyped. Your saved progress is still here.
      </p>
      <div className="mt-8">
        <Button href={LESSONS_HREF} variant="advance" size="lg" fullWidth className="sm:w-auto">
          See all lessons
        </Button>
      </div>
    </Container>
  );
}
