import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

/** Shown for a match ID that is not one of the player's own normal or ranked games. */
export default function GameNotFound() {
  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <h1 className="text-3xl sm:text-4xl">We couldn&apos;t find that game</h1>
      <p className="mt-4 text-ink-muted">
        It may be from another mode, from a different Riot ID, or the link may be mistyped. Your
        own games are all on the games list.
      </p>
      <div className="mt-8">
        <Button href="/matches" size="lg" fullWidth className="sm:w-auto">
          Go to your games
        </Button>
      </div>
    </Container>
  );
}
