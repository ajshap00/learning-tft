import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LESSONS_HREF } from "@/lib/lessons/types";

const BODY =
  "Linking a Riot ID, your game history, ranked standings and coaching grades are open to invited testers only for now.";

/**
 * Shown where a Riot-powered feature would be (linking, My progress, a game
 * page) to anyone not on the private tester list (lib/access/riot-gate.ts).
 * Where it is the whole page (/link, a game page) it is a card with an `h2`
 * under the page's own `PageHeader`; on My progress it is `note`, one small
 * line under the learning report card (2026-11-16 visual audit: most
 * visitors can't use it, so it is never the biggest heading on the page).
 */
export function RiotPrivateTestNotice({
  className = "mt-8",
  actions = true,
  note = false,
}: {
  /** The three buttons; off where the page already offers the lessons and quizzes. */
  actions?: boolean;
  /** One small line with a "For invited testers" badge instead of the card (My progress). */
  note?: boolean;
  /** Placement classes (default: 32px down). */
  className?: string;
}) {
  if (note)
    return (
      <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-muted ${className}`}>
        <Badge>For invited testers</Badge>
        <span>Riot-powered coaching (your game history, ranked standings and coaching grades) is open to invited testers only for now.</span>
      </p>
    );
  return (
    <Card className={`max-w-2xl ${className}`}>
      <h2 className="text-h2">Riot-powered coaching is for invited testers</h2>
      <p className="mt-3 max-w-prose text-body">
        {BODY} Everything else is open to everyone: the lessons, the quizzes, the cheat sheet with its practice round
        and the recommended boards.
      </p>
      {actions && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button href={LESSONS_HREF} size="lg" fullWidth className="sm:w-auto">
            Go to the lessons
          </Button>
          <Button href="/quizzes" variant="secondary" size="lg" fullWidth className="sm:w-auto">
            Take a quiz
          </Button>
          <Button href="/boards" variant="quiet" size="lg" fullWidth className="sm:w-auto">
            See the boards
          </Button>
        </div>
      )}
    </Card>
  );
}
