import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkRiotIdForm } from "@/components/riot/LinkRiotIdForm";
import { RiotPrivateTestNotice } from "@/components/riot/RiotPrivateTestNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { getRiotTester } from "@/lib/access/riot-gate";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { getCurrentPlayer } from "@/lib/player/session";

export const metadata: Metadata = { title: "Link your Riot ID · Learning TFT" };

/**
 * Link Riot ID: enter name#tag, confirm the account Riot found, save.
 * The page reads the session, so everything under the heading sits inside
 * Suspense (Cache Components rule). Anyone who is not an invited tester sees
 * only the notice, not the linking intro.
 */
export default function LinkPage() {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Link your Riot ID" />
      <Suspense fallback={<FormSkeleton />}>
        <LinkContent />
      </Suspense>
    </Container>
  );
}

/** What a Riot ID is and what linking reads, then the form or the linked account, then the way out. */
function TesterFrame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="mt-3 max-w-prose text-lg">
        Your <strong>Riot ID</strong> is the name you play under, followed by a short tag after a
        #. Linking it lets us load the games you have finished, so we can look at them together.
      </p>
      <p className="mt-3 max-w-prose text-base text-ink-muted">
        We only read finished games. Nothing here watches a game while you play, and we never
        keep other players&apos; names: we look them up from Riot when you open a game.
      </p>
      <div className="mt-8 sm:mt-10">{children}</div>
      <p className="mt-10 border-t border-line pt-6 text-base text-ink-muted">
        Not ready yet?{" "}
        <Button href={LESSONS_HREF} variant="ghost" className="-ml-3">
          Skip for now and keep learning
        </Button>
      </p>
    </>
  );
}

function FormSkeleton() {
  return (
    <div aria-hidden="true" className="mt-8 sm:mt-10">
      <div className="h-6 w-40 rounded-full bg-sunken" />
      <div className="mt-4 h-14 rounded-control bg-sunken" />
      <div className="mt-6 h-14 w-48 rounded-control bg-sunken" />
    </div>
  );
}

async function LinkContent() {
  // Private testers only (lib/access/riot-gate.ts); everyone else sees the notice.
  if (!(await getRiotTester())) return <RiotPrivateTestNotice />;
  const player = await getCurrentPlayer();
  const linked = player?.riotAccount;

  if (!linked)
    return (
      <TesterFrame>
        <LinkRiotIdForm replacing={false} />
      </TesterFrame>
    );

  return (
    <TesterFrame>
      <Card padding="md" className="flex flex-col gap-1">
        <p className="text-base text-ink-muted">Linked now</p>
        <p className="text-2xl font-extrabold break-words">
          {linked.gameName}
          <span className="text-ink-muted">#{linked.tagLine}</span>
        </p>
        <p className="mt-2">
          <Button href="/matches" variant="ghost" className="-ml-5">
            Go to your profile
          </Button>
        </p>
      </Card>
      <h2 className="mt-12 text-2xl">Link a different Riot ID</h2>
      <p className="mt-2 mb-6 text-base text-ink-muted">
        You can link one Riot ID at a time. Linking another one replaces this one; the games and grades you already have stay in your history.
      </p>
      <LinkRiotIdForm replacing />
    </TesterFrame>
  );
}
