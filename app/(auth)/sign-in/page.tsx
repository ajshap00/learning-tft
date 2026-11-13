import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusNotice } from "@/components/ui/StatusNotice";
import { auth } from "@/lib/auth";
import { SIGN_IN_PROVIDERS, providerReady, safeNext, signInErrorMessage } from "@/lib/auth/sign-in";
import { continueWithProvider } from "./actions";

export const metadata: Metadata = { title: "Sign in · Learning TFT" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Sign in (bare for now; the finished page comes with the header menu in
 * step 7 of docs/milestone-4-plan.md). The first sign-in creates the account.
 * The query and the session are read per request, so that part sits inside
 * Suspense (Cache Components rule); the heading renders at once.
 */
export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container width="narrow" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="Sign in"
        intro="Keep your lessons, quiz grades and games on any device. No account is needed to learn."
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<OptionsSkeleton />}>
          <SignInOptions searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

function OptionsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="h-14 rounded-control bg-sunken" />
      <div className="h-14 rounded-control bg-sunken" />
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
  const session = await auth();

  if (session?.user) {
    return (
      <div className="flex flex-col gap-4">
        <StatusNotice tone="success" label="Signed in">
          You are signed in as {session.user.email}.
        </StatusNotice>
        <p>
          <Button href={next} size="lg">
            Carry on
          </Button>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <StatusNotice tone="problem">{error}</StatusNotice>}
      {SIGN_IN_PROVIDERS.map((provider) => {
        const ready = providerReady(provider.id);
        return (
          <form key={provider.id} action={continueWithProvider} className="flex flex-col gap-2">
            <input type="hidden" name="provider" value={provider.id} />
            <input type="hidden" name="next" value={next} />
            <Button type="submit" size="lg" fullWidth disabled={!ready} variant={ready ? "primary" : "secondary"}>
              {provider.label}
            </Button>
            {!ready && <p className="text-base text-ink-muted">Not set up yet.</p>}
          </form>
        );
      })}
    </div>
  );
}
