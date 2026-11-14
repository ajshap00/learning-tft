import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * Shown where a Riot-powered feature would be (linking, Profile, a game page)
 * to anyone not on the private tester list (lib/access/riot-gate.ts).
 */
export function RiotPrivateTestNotice({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <Card padding="lg" className="mx-auto mt-8 max-w-2xl">
      <Heading className="text-2xl sm:text-3xl">Game coaching is in a private test</Heading>
      <p className="mt-3 max-w-prose text-base">
        Loading your games from Riot, the coaching grades for them and ranked standings are open to a small group of testers for
        now. Everything else is open to everyone: the lessons, the quizzes, the cheat sheet with its practice
        round and the recommended boards.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button href={LESSONS_HREF} size="lg" fullWidth className="sm:w-auto">
          Go to the lessons
        </Button>
        <Button href="/quizzes" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Take a quiz
        </Button>
        <Button href="/boards" variant="ghost" size="lg" fullWidth className="sm:w-auto">
          See the boards
        </Button>
      </div>
    </Card>
  );
}
