// Mixed-case lesson URLs: Next matches the rewrites in next.config.ts without
// regard to case (config/lesson-routes.ts), so /lessons/quick-start/How-You-Win
// would stream a 200. Any lesson URL with a capital letter gets a permanent
// redirect to the same path in lowercase; that URL then opens a known page or
// answers 404 through the rewrites. No lesson data is bundled here.
// Also /profile, the page's name in the menus, sends you on to /matches, where Profile lives.
// And a game address that isn't a Riot match id (/matches/<id>) answers a real 404 before the page
// streams, for everyone, so nothing about which games exist leaks.
import { NextResponse, type NextRequest } from "next/server";

/** The lowercase form of a lesson path with a capital letter, or null when there is nothing to redirect. */
export function lowercaseLessonPath(pathname: string): string | null {
  if (!pathname.startsWith("/lessons/") || !/[A-Z]/.test(pathname)) return null;
  return pathname.toLowerCase();
}

/** Where Profile lives: the menus call it Profile, so /profile goes there. */
export const PROFILE_PATH = "/matches";

/** A Riot match id: platform, underscore, game number (for example NA1_1234567890). */
const MATCH_ID = /^[A-Z0-9]{2,6}_\d{1,20}$/;

/** True for a game address whose id can't be a Riot match id. */
export function badMatchPath(pathname: string): boolean {
  const m = /^\/matches\/([^/]+)\/?$/.exec(pathname);
  if (m === null) return false;
  try {
    return !MATCH_ID.test(decodeURIComponent(m[1]));
  } catch {
    return true; // a malformed escape can't be a match id
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (badMatchPath(pathname)) return NextResponse.rewrite(new URL("/not-a-page", request.url));
  const target = pathname === "/profile" ? PROFILE_PATH : lowercaseLessonPath(pathname);
  if (!target) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ["/lessons/:path*", "/profile", "/matches/:path*"],
};
