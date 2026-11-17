import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/site/AccountMenu";
import { CheckIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { YOUR_DATA_HREF, YourData } from "@/components/site/YourData";
import { SIGN_IN_PROVIDERS, providerReady, safeNext, signInErrorMessage } from "@/lib/auth/sign-in";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { getSessionUser } from "@/lib/player/session";
import { continueWithProvider } from "./actions";

export const metadata: Metadata = { title: "Sign in · Learning TFT" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const KEEPS = ["Lessons you have finished", "Your quiz grades and final quiz results", "Your Riot ID and graded games, for invited testers"];

/**
 * Sign in with Google or Discord. The first sign-in creates the account, so
 * there is no separate sign-up page. The query and the session are read per
 * request, so that part sits inside Suspense (Cache Components rule); the
 * heading and the list of what an account keeps render at once, leading,
 * with what we fetch from Riot (for invited testers) folded below them. The
 * footer's "Your data" link goes to its own page (app/(auth)/your-data).
 */
export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-start md:gap-10">
        <header>
          <h1 className="text-4xl sm:text-5xl">Sign in</h1>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            Keep your learning on any device. No account is needed to learn.
          </p>
          <ul className="m-0 mt-6 list-none space-y-3 p-0" aria-label="What your account keeps">
            {KEEPS.map((line) => (
              <li key={line} className="flex items-center gap-3 text-lg">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-correct-tint text-correct">
                  <CheckIcon size={18} />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </header>
        <div className="ruled rounded-card bg-surface p-6 shadow-lift sm:p-8 motion-safe:animate-rise">
          <Suspense fallback={<OptionsSkeleton />}>
            <SignInOptions searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <YourData settingsLink open={false} />
    </Container>
  );
}

function OptionsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="h-5 w-40 rounded-full bg-sunken" />
      <div className="h-14 rounded-control bg-sunken" />
      <div className="h-14 rounded-control bg-sunken" />
      <div className="h-12 rounded-control bg-sunken" />
    </div>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function SignInOptions({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNext(first(params.next) ?? "/");
  const error = signInErrorMessage(first(params.error));
  const user = await getSessionUser();

  if (user) {
    return (
      <div className="flex flex-col gap-4">
        <p className="m-0 text-base text-ink-muted">
          You are signed in as
          <span className="block text-lg font-bold break-all text-ink">{user.email ?? "your account"}</span>
        </p>
        <Button href={next} size="lg" fullWidth>
          Carry on
        </Button>
        <SignOutButton className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-control text-base font-bold text-primary underline-offset-4 hover:bg-primary-tint hover:underline" label="Sign out of this account" />
      </div>
    );
  }

  const anyReady = SIGN_IN_PROVIDERS.some((p) => providerReady(p.id));
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl">Choose how to sign in</h2>
      {error && <StatusNotice tone="problem" label="Not signed in">{error}</StatusNotice>}
      {SIGN_IN_PROVIDERS.map((provider) => {
        const ready = providerReady(provider.id);
        return (
          <form key={provider.id} action={continueWithProvider}>
            <input type="hidden" name="provider" value={provider.id} />
            <input type="hidden" name="next" value={next} />
            <Button type="submit" size="lg" fullWidth disabled={!ready} variant="secondary">
              {provider.label}
            </Button>
          </form>
        );
      })}
      {!anyReady && (
        <p className="m-0 text-base text-ink-muted">Sign-in is not switched on yet. Everything else works without it.</p>
      )}
      <p className="m-0 text-base text-ink-muted">
        The first sign-in makes your account. From Google or Discord we keep only your email address and their ID for your account.{" "}
        <Link href={YOUR_DATA_HREF} className="-my-3 inline-block py-3 font-bold text-primary underline underline-offset-4 hover:text-ink">
          More about your data
        </Link>
      </p>
      <Button href={LESSONS_HREF} variant="quiet" fullWidth>
        Learn without an account
      </Button>
    </div>
  );
}
