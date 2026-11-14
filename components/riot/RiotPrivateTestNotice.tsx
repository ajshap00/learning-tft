import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * Shown where a Riot-powered feature would be (linking, Profile, a game page)
 * to anyone not on the private tester list (lib/access/riot-gate.ts).
 */
export function RiotPrivateTestNotice({
  headingLevel = 2,
  className = "mx-auto mt-8",
  actions = true,
}: {
  headingLevel?: 1 | 2;
  /** The three buttons; off where the page already offers the lessons and quizzes (Profile). */
  actions?: boolean;
  /** Placement classes (default: centered, 32px down). */
  className?: string;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <Card padding="lg" className={`max-w-2xl ${className}`}>
      <Heading className="text-2xl sm:text-3xl">Riot-powered coaching is for invited testers</Heading>
      <p className="mt-3 max-w-prose text-base">
        Linking a Riot ID, your game history, ranked standings and coaching grades are open to invited testers only for
        now. Everything else is open to everyone: the lessons, the quizzes, the cheat sheet with its practice round and
        the recommended boards.
      </p>
      {actions && (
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
      )}
    </Card>
  );
}
