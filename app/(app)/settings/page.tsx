import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DeleteDataForm } from "@/components/account/DeleteDataForm";
import { SignOutButton } from "@/components/site/AccountMenu";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader, SectionHeading } from "@/components/ui/PageHeader";
import { canUseRiot } from "@/lib/access/riot-testers";
import { getPrisma } from "@/lib/db/prisma";
import { getCurrentPlayer, getSessionUser } from "@/lib/player/session";

export const metadata: Metadata = { title: "Settings · Learning TFT" };

/** Plain names for the sign-in methods an Account row can have. */
const METHOD_NAMES: Record<string, string> = { google: "Google", discord: "Discord", dev: "Test sign-in (development only)" };

const QUIET_BUTTON =
  "inline-flex min-h-12 cursor-pointer items-center justify-center rounded-control border-2 border-line-strong bg-surface px-5 text-base font-bold text-ink shadow-press-quiet transition-colors duration-150 hover:border-ink-muted";

/**
 * Settings (spec screen 13): who you are signed in as and how, the Riot ID,
 * signing out here or everywhere, and deleting the account. A guest with
 * data on this site can sign in or delete it; with neither a session nor
 * guest data there is nothing to set, so it goes to sign in. Reads cookies,
 * so the content streams in inside Suspense.
 */
export default function SettingsPage() {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Settings" />
      <Suspense fallback={<div aria-hidden="true" className="mt-8 h-96 rounded-card bg-sunken" />}>
        <SettingsContent />
      </Suspense>
    </Container>
  );
}

async function SettingsContent() {
  const [user, player] = await Promise.all([getSessionUser(), getCurrentPlayer()]);
  if (!user && !player) redirect("/sign-in?next=%2Fsettings");
  // The stored Riot ID is shown to private testers only (lib/access/riot-testers.ts); others just learn that one is saved.
  const riotAccess = canUseRiot(user);
  const linked = Boolean(player?.riotAccount);
  const riot = riotAccess && player?.riotAccount ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}` : null;

  if (!user) {
    return (
      <>
        <section aria-labelledby="keep-heading" className="mt-10">
          <SectionHeading id="keep-heading" title="Sign in to keep your progress" />
          <p className="mt-3 max-w-prose text-base text-ink-muted">
            Right now your lessons and quiz grades are saved in this browser only.
            {linked ? ` Your Riot ID${riot ? ` ${riot}` : ""}, your games and their coaching grades are stored on our server, linked to this browser.` : ""}{" "}
            Sign in and they move into your account, on any device.
            {linked ? " If that account already has a different Riot ID, it keeps its own and this one is dropped." : ""}
          </p>
          <Button href="/sign-in?next=%2Fsettings" className="mt-5">
            Sign in
          </Button>
        </section>
        <WhatWeKeep />
        <DeleteSection
          title="Delete my data on this site"
          text={`Deletes your Riot ID link, your games and their coaching grades from our database, and the lessons and quiz grades saved in this browser. ${SHARED_GAMES} This cannot be undone.`}
          action="Delete my data"
        />
      </>
    );
  }

  const accounts = await getPrisma().account.findMany({ where: { userId: user.id }, select: { provider: true } });
  const methods = accounts.map((a) => METHOD_NAMES[a.provider] ?? a.provider).join(", ") || "None";

  return (
    <>
      <section aria-labelledby="account-heading" className="mt-10">
        <SectionHeading id="account-heading" title="Your account" />
        <Card className="mt-5">
          <dl className="m-0 grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
            <dt className="text-base text-ink-muted">Email</dt>
            <dd className="m-0 text-lg font-bold break-all">{user.email ?? "No email"}</dd>
            <dt className="text-base text-ink-muted">Sign-in method</dt>
            <dd className="m-0 text-lg font-bold">{methods}</dd>
            <dt className="text-base text-ink-muted">Riot ID</dt>
            <dd className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-lg font-bold">
              {riot ?? (
                <span className="font-normal text-ink-muted">
                  {riotAccess ? "Not linked yet" : `${linked ? "Saved. " : ""}Riot features are in a private test for now.`}
                </span>
              )}
              {riotAccess && (
                <Link href="/link" className="-my-3 inline-block py-3 text-base text-primary underline underline-offset-4 hover:text-ink">
                  {riot ? "Change" : "Link your Riot ID"}
                  {riot && <span className="sr-only"> Riot ID</span>}
                </Link>
              )}
            </dd>
          </dl>
        </Card>
      </section>

      <section aria-labelledby="signout-heading" className="mt-16">
        <SectionHeading id="signout-heading" title="Signing out" />
        <p className="mt-3 max-w-prose text-base text-ink-muted">
          Signing out clears the lessons and quiz grades saved in this browser. They stay safe in your account.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <SignOutButton className={QUIET_BUTTON} label="Sign out" />
          <SignOutButton className={QUIET_BUTTON} label="Sign out on every device" everywhere />
        </div>
      </section>

      <WhatWeKeep />

      <DeleteSection
        title="Delete account"
        text={`Deletes your account: your email, sign-in methods, Riot ID link, your games and their coaching grades, lesson progress and quiz grades. ${SHARED_GAMES} This cannot be undone.`}
        action="Delete my account"
      />
    </>
  );
}

/** A finished match is stored once for everyone in it, so deleting one player leaves it in the others' histories (lib/player/forget.ts). */
const SHARED_GAMES = "A game another player on this site also played stays in their history.";

/**
 * What linking a Riot ID fetches and who sees it. Every sentence is checked
 * against the code: lib/matches/sync.ts (recent games; other players' names
 * removed before a match is first stored), lib/matches/ranks.ts (standings
 * when Profile or a game opens), lib/matches/lobby.ts
 * (names looked up, not kept) and the Sample* tables (no names or player IDs).
 */
function WhatWeKeep() {
  return (
    <section aria-labelledby="keep-data-heading" className="mt-16">
      <SectionHeading id="keep-data-heading" title="What we fetch from Riot" />
      <ul className="mt-3 max-w-prose list-disc space-y-2 pl-6 text-base text-ink-muted marker:text-ink-muted">
        <li>
          When you link a Riot ID, we fetch your Riot account (its player ID and Riot ID) and your recent finished TFT games.
        </li>
        <li>When you open your profile or a game, we fetch current ranked standings for you and the players in that game.</li>
        <li>Your game history and coaching grades are shown only to you.</li>
        <li>
          When we store a game, we keep only the Riot ID of the player who brought it in and remove everyone else&apos;s. We look
          up other players&apos; current names from Riot when you open a game and don&apos;t keep them.
        </li>
        <li>For team statistics, we sample high-ranked games separately and store them without names, Riot IDs or player IDs.</li>
      </ul>
    </section>
  );
}

function DeleteSection({ title, text, action }: { title: string; text: string; action: string }) {
  return (
    <section aria-labelledby="delete-heading" className="mt-16">
      <SectionHeading id="delete-heading" title={title} />
      <div className="mt-5 rounded-card bg-surface p-5 shadow-card ring-2 ring-retry/40 sm:p-6">
        <p className="m-0 max-w-prose text-base">{text}</p>
        <DeleteDataForm action={action} />
      </div>
    </section>
  );
}
