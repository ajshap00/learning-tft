"use server";

import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";
import { isSignInProviderId, providerReady, safeNext } from "@/lib/auth/sign-in";

/**
 * A sign-in button's form: hands over to Google or Discord, then back to
 * `next`. Both fields come from the browser, so both are checked again here.
 * `signIn` ends by redirecting (it throws Next's redirect), so it is not
 * wrapped in a try/catch.
 */
export async function continueWithProvider(formData: FormData) {
  const provider = formData.get("provider");
  const next = safeNext(formData.get("next"));
  if (!isSignInProviderId(provider) || !providerReady(provider)) {
    redirect(`/sign-in?error=Configuration&next=${encodeURIComponent(next)}`);
  }
  await signIn(provider, { redirectTo: next });
}
