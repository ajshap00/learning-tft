import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SignOutButton } from "@/components/site/AccountMenu";
import { CheckIcon } from "@/components/lesson/icons";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { TextLink } from "@/components/site/LegalPage";
import { YOUR_DATA_HREF, YourData } from "@/components/site/YourData";
import { PRIVACY_HREF, TERMS_HREF } from "@/config/site";
import { SIGN_IN_PROVIDERS, providerReady, safeNext, signInErrorMessage, type SignInProviderId } from "@/lib/auth/sign-in";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { getSessionUser } from "@/lib/player/session";
import { continueWithProvider } from "./actions";

export const metadata: Metadata = { title: "Sign in · Learning TFT" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const KEEPS = ["Lessons you have finished", "Your quiz grades and final quiz results", "Your Riot ID and graded games, for invited testers"];

/** Each provider's own mark, drawn inline (no package): Google's standard four-colour G, Discord's mark in its blurple. Decoration: the label names the provider. */
const PROVIDER_LOGO: Record<SignInProviderId, ReactNode> = {
  google: (
    <svg aria-hidden="true" viewBox="0 0 48 48" width={22} height={22} className="shrink-0">
      <path fill="#FBBC05" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#EA4335" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#34A853" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#4285F4" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  ),
  discord: (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={22} height={22} className="shrink-0" fill="#5865F2">
      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z" />
    </svg>
  ),
};

/**
 * Sign in with Google or Discord. The first sign-in creates the account, so
 * there is no separate sign-up page. The query and the session are read per
 * request, so that part sits inside Suspense (Cache Components rule); the
 * title (PageHeader) and the list of what an account keeps render at once,
 * leading. Under the title, the list and the sign-in card share one grid row
 * across the page's width (the card at the right edge, 2026-11-16 visual
 * audit), so their tops line up; what we fetch from Riot (for invited
 * testers) is folded under the list. On phones the card comes first. The
 * footer's "Your data" link goes to its own page (app/(auth)/your-data).
 */
export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader title="Sign in" intro="Keep your learning on any device. No account is needed to learn." />
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] md:items-start md:gap-12">
        <div>
          <ul className="m-0 list-none space-y-3 p-0" aria-label="What your account keeps">
            {KEEPS.map((line) => (
              <li key={line} className="flex items-center gap-3 text-body">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-correct-tint text-correct">
                  <CheckIcon size={18} />
                </span>
                {line}
              </li>
            ))}
          </ul>
          <YourData settingsLink open={false} className="mt-8" />
        </div>
        {/* First on phones, so the way in comes before the small print. */}
        <Card className="max-md:order-first motion-safe:animate-rise">
          <Suspense fallback={<OptionsSkeleton />}>
            <SignInOptions searchParams={searchParams} />
          </Suspense>
        </Card>
      </div>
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
        <p className="m-0 text-body text-ink-muted">
          You are signed in as
          <span className="block text-body font-bold break-all text-ink">{user.email ?? "your account"}</span>
        </p>
        <Button href={next} size="lg" fullWidth>
          Carry on
        </Button>
        <SignOutButton className={`${buttonClass("secondary")} w-full`} label="Sign out of this account" />
      </div>
    );
  }

  const anyReady = SIGN_IN_PROVIDERS.some((p) => providerReady(p.id));
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-h3">Choose how to sign in</h2>
      {error && <StatusNotice tone="problem" label="Not signed in">{error}</StatusNotice>}
      {SIGN_IN_PROVIDERS.map((provider) => {
        const ready = providerReady(provider.id);
        return (
          <form key={provider.id} action={continueWithProvider}>
            <input type="hidden" name="provider" value={provider.id} />
            <input type="hidden" name="next" value={next} />
            <Button type="submit" size="lg" fullWidth disabled={!ready} variant="secondary">
              {PROVIDER_LOGO[provider.id]}
              {provider.label}
            </Button>
          </form>
        );
      })}
      {anyReady && (
        <p className="m-0 text-small text-ink-muted">
          By signing in you agree to the{" "}
          <TextLink href={TERMS_HREF}>Terms</TextLink>{" "}
          and{" "}
          <TextLink href={PRIVACY_HREF}>Privacy Policy</TextLink>
          .
        </p>
      )}
      {!anyReady && (
        <p className="m-0 text-body text-ink-muted">Sign-in is not switched on yet. Everything else works without it.</p>
      )}
      <p className="m-0 text-small text-ink-muted">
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
