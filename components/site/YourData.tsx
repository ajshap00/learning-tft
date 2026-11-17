import Link from "next/link";
import { PlusIcon } from "@/components/lesson/icons";
import { SectionHeading } from "@/components/ui/PageHeader";

/** Where the footer's "Your data" link lands: its own page (app/(auth)/your-data), which everyone can open without meeting a sign-in form. */
export const YOUR_DATA_HREF = "/your-data";

/**
 * What linking a Riot ID fetches and who sees it: in full on the Your data
 * page, folded on the sign-in page and in Settings (open at first for an
 * invited tester there), since most players never link one. Every sentence is checked against the code:
 * app/api/riot/link/route.ts (linking looks up the account only),
 * lib/matches/sync.ts (games load when the player presses the sync button;
 * other players' names removed before a match is first stored),
 * lib/matches/ranks.ts (standings when My progress or a game opens),
 * lib/matches/lobby.ts (names looked up, not kept) and the Sample* tables
 * (no names or player IDs). Riot-powered features are for invited testers
 * only (lib/access/riot-testers.ts).
 */
export function YourData({
  settingsLink = false,
  className = "mt-16",
  open,
}: {
  settingsLink?: boolean;
  className?: string;
  /**
   * Folded under its heading (sign-in, Settings), open at first when true (an invited tester's Settings). Left
   * out, the section shows in full (the Your data page).
   */
  open?: boolean;
}) {
  const intro = "Riot-powered coaching is for invited testers. If you are one and link a Riot ID, this is what happens.";
  const list = (
    <ul className="mt-4 max-w-prose list-disc space-y-2 pl-6 text-body text-ink-muted marker:text-ink-muted">
      <li>
        When you link a Riot ID, we fetch your Riot account (its player ID and Riot ID). When you press Load my games or Check
        for new games, we fetch your recent finished TFT games.
      </li>
      <li>When you open My progress or a game, we fetch current ranked standings for you and the players in that game.</li>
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
  );
  return (
    <section aria-labelledby="your-data" className={className}>
      {open === undefined ? (
        <>
          <SectionHeading id="your-data" title="What we fetch from Riot" intro={intro} />
          {list}
        </>
      ) : (
        // The standard card (ui/Card's surface, hairline and drop; 16px padding on phones, 24px from 640px), not a sunken bar (2026-11-16).
        <details open={open} className="motion-details group rounded-card bg-surface shadow-card">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-4 py-3 sm:px-6 [&::-webkit-details-marker]:hidden">
            <h2 id="your-data" className="text-h3">
              What we fetch from Riot <span className="text-small font-bold text-ink-muted">(invited testers)</span>
            </h2>
            <span aria-hidden="true" className="shrink-0 text-ink-muted transition-transform group-open:rotate-45">
              <PlusIcon size={20} />
            </span>
          </summary>
          <div className="px-4 pb-6 sm:px-6">
            <p className="m-0 max-w-prose text-body text-ink-muted">{intro}</p>
            {list}
          </div>
        </details>
      )}
      {settingsLink && (
        <p className="mt-4 max-w-prose text-body text-ink-muted">
          Signed in? In{" "}
          <Link href="/settings" className="-my-3 inline-block py-3 font-bold text-primary underline underline-offset-4 hover:text-ink">
            Settings
          </Link>{" "}
          you can sign out on every device or delete your account and everything tied to it.
        </p>
      )}
    </section>
  );
}
