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
  const riot = player?.riotAccount ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}` : null;

  if (!user) {
    return (
      <>
        <section aria-labelledby="keep-heading" className="mt-10">
          <SectionHeading id="keep-heading" title="Sign in to keep your progress" />
          <p className="mt-3 max-w-prose text-base text-ink-muted">
            Right now your lessons, quiz grades{riot ? `, your Riot ID ${riot}` : ""} and games are saved in this browser only.
            Sign in and they move into your account, on any device.
          </p>
          <Button href="/sign-in?next=%2Fsettings" className="mt-5">
            Sign in
          </Button>
        </section>
        <DeleteSection
          title="Delete my data on this site"
          text="Deletes your Riot ID link, your games and their coaching grades from our database, and the lessons and quiz grades saved in this browser. This cannot be undone."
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
              {riot ?? <span className="font-normal text-ink-muted">Not linked yet</span>}
              <Link href="/link" className="-my-3 inline-block py-3 text-base text-primary underline underline-offset-4 hover:text-ink">
                {riot ? "Change" : "Link your Riot ID"}
                {riot && <span className="sr-only"> Riot ID</span>}
              </Link>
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

      <DeleteSection
        title="Delete account"
        text="Deletes your account and everything tied to it: your email, sign-in method, Riot ID link, games and their coaching grades, lesson progress and quiz grades. This cannot be undone."
        action="Delete my account"
      />
    </>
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
