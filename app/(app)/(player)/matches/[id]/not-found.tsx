import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";

/** Shown for a match ID that is not one of the player's own normal or ranked games. */
export default function GameNotFound() {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="We couldn't find that game"
        intro="It may be from another mode or a different Riot ID, or the link may be mistyped. Your own games are all on your profile."
      />
      <div className="mt-8">
        <Button href="/matches#games" size="lg" fullWidth className="sm:w-auto">
          Go to your profile
        </Button>
      </div>
    </Container>
  );
}
