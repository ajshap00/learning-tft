import Link from "next/link";
import { SectionHeading } from "@/components/ui/PageHeader";

/** Where the footer's "Your data" link lands: the sign-in page, which everyone can open (Settings needs an account or guest data). */
export const YOUR_DATA_HREF = "/sign-in#your-data";

/**
 * What linking a Riot ID fetches and who sees it, on the sign-in page (for
 * everyone) and in Settings. Every sentence is checked against the code:
 * app/api/riot/link/route.ts (linking looks up the account only),
 * lib/matches/sync.ts (games load when the player presses the sync button;
 * other players' names removed before a match is first stored),
 * lib/matches/ranks.ts (standings when Profile or a game opens),
 * lib/matches/lobby.ts (names looked up, not kept) and the Sample* tables
 * (no names or player IDs). Riot-powered features are for invited testers
 * only (lib/access/riot-testers.ts).
 */
export function YourData({ settingsLink = false }: { settingsLink?: boolean }) {
  return (
    <section aria-labelledby="your-data" className="mt-16">
      <SectionHeading
        id="your-data"
        title="What we fetch from Riot"
        intro="Riot-powered coaching is for invited testers. If you are one and link a Riot ID, this is what happens."
      />
      <ul className="mt-4 max-w-prose list-disc space-y-2 pl-6 text-base text-ink-muted marker:text-ink-muted">
        <li>
          When you link a Riot ID, we fetch your Riot account (its player ID and Riot ID). When you press Load my games or Check
          for new games, we fetch your recent finished TFT games.
        </li>
        <li>When you open your profile or a game, we fetch current ranked standings for you and the players in that game.</li>
        <li>
          Your game history and coaching grades are shown only to you. They stay in your account if you link a different Riot ID,
          until you delete your account.
        </li>
        <li>
          When we store a game, we keep only the Riot ID of the player who brought it in and remove everyone else&apos;s. We look
          up other players&apos; current names from Riot when you open a game and don&apos;t keep them.
        </li>
        <li>For team statistics, we sample high-ranked games separately and store them without names, Riot IDs or player IDs.</li>
      </ul>
      {settingsLink && (
        <p className="mt-4 max-w-prose text-base text-ink-muted">
          Signed in? In{" "}
          <Link href="/settings" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
            Settings
          </Link>{" "}
          you can sign out on every device or delete your account and everything tied to it.
        </p>
      )}
    </section>
  );
}
