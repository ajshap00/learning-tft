// Mixed-case lesson URLs: Next matches the rewrites in next.config.ts without
// regard to case (config/lesson-routes.ts), so /lessons/quick-start/How-You-Win
// would stream a 200. Any lesson URL with a capital letter gets a permanent
// redirect to the same path in lowercase; that URL then opens a known page or
// answers 404 through the rewrites. No lesson data is bundled here.
// Also /profile, the page's name in the menus, sends you on to /matches, where Profile lives.
import { NextResponse, type NextRequest } from "next/server";

/** The lowercase form of a lesson path with a capital letter, or null when there is nothing to redirect. */
export function lowercaseLessonPath(pathname: string): string | null {
  if (!pathname.startsWith("/lessons/") || !/[A-Z]/.test(pathname)) return null;
  return pathname.toLowerCase();
}

/** Where Profile lives: the menus call it Profile, so /profile goes there. */
export const PROFILE_PATH = "/matches";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const target = pathname === "/profile" ? PROFILE_PATH : lowercaseLessonPath(pathname);
  if (!target) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ["/lessons/:path*", "/profile"],
};
