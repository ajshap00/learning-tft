import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export default function LessonNotFound() {
  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <h1 className="text-3xl sm:text-4xl">We could not find that lesson</h1>
      <p className="mt-4 text-ink-muted">
        The link may be old or mistyped. Your saved progress is still here.
      </p>
      <div className="mt-8">
        <Button href="/lessons/quick-start" size="lg" fullWidth className="sm:w-auto">
          Go to the tutorial
        </Button>
      </div>
    </Container>
  );
}
