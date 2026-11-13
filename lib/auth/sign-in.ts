/**
 * Sign-in page rules that need no Auth.js runtime: which providers exist and
 * whether their keys are set, the `?next=` check, and plain error messages.
 */

export const SIGN_IN_PROVIDERS = [
  { id: "google", label: "Continue with Google", envPrefix: "AUTH_GOOGLE" },
  { id: "discord", label: "Continue with Discord", envPrefix: "AUTH_DISCORD" },
] as const;

export type SignInProviderId = (typeof SIGN_IN_PROVIDERS)[number]["id"];

type Env = Record<string, string | undefined>;

export function isSignInProviderId(value: unknown): value is SignInProviderId {
  return SIGN_IN_PROVIDERS.some((p) => p.id === value);
}

/**
 * The provider's client ID and secret, or null while either is empty (the
 * owner has not registered that app yet). Server-only callers: the secret
 * must never be passed to a page. Pages use `providerReady`.
 */
export function providerCredentials(
  id: SignInProviderId,
  env: Env = process.env,
): { clientId: string; clientSecret: string } | null {
  const prefix = SIGN_IN_PROVIDERS.find((p) => p.id === id)!.envPrefix;
  const clientId = env[`${prefix}_ID`]?.trim();
  const clientSecret = env[`${prefix}_SECRET`]?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Whether this provider's button can work. A boolean only, safe to hand to a page. */
export function providerReady(id: SignInProviderId, env: Env = process.env): boolean {
  return providerCredentials(id, env) !== null;
}

/**
 * Where to go after signing in. Only a path on this site: one leading slash,
 * not "//" or "/\" (both mean another site to a browser), no spaces or
 * control characters. Anything else goes home.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 512) return "/";
  if (!/^\/(?![/\\])[^\s\\]*$/.test(value)) return "/";
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}

/** Our own `?error=` codes for a provider that has not checked the email address yet. */
export const UNVERIFIED_EMAIL_ERRORS = {
  google: "GoogleEmailUnverified",
  discord: "DiscordEmailUnverified",
} as const satisfies Record<SignInProviderId, string>;

/** Plain words for Auth.js's `?error=` codes (and our own above). Unknown codes get the general line. */
export function signInErrorMessage(code: unknown): string | null {
  if (typeof code !== "string" || code === "") return null;
  switch (code) {
    case UNVERIFIED_EMAIL_ERRORS.discord:
      return "Verify your email in Discord first, then try again.";
    case UNVERIFIED_EMAIL_ERRORS.google:
      return "Verify your email with Google first, then try again.";
    case "OAuthAccountNotLinked":
      return "You signed in with the other button before. Use that one.";
    case "AccessDenied":
      return "Sign-in was cancelled or not allowed. You can try again.";
    case "Configuration":
      return "Sign-in is not working on our side right now. Please try again later.";
    default:
      return "Something went wrong while signing in. Please try again.";
  }
}
