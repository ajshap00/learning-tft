// Mixed-case lesson URLs: Next matches the rewrites in next.config.ts without
// regard to case (config/lesson-routes.ts), so /lessons/quick-start/How-You-Win
// would stream a 200. Any lesson URL with a capital letter gets a permanent
// redirect to the same path in lowercase; that URL then opens a known page or
// answers 404 through the rewrites. No lesson data is bundled here.
import { NextResponse, type NextRequest } from "next/server";

/** The lowercase form of a lesson path with a capital letter, or null when there is nothing to redirect. */
export function lowercaseLessonPath(pathname: string): string | null {
  if (!pathname.startsWith("/lessons/") || !/[A-Z]/.test(pathname)) return null;
  return pathname.toLowerCase();
}

export function proxy(request: NextRequest) {
  const target = lowercaseLessonPath(request.nextUrl.pathname);
  if (!target) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ["/lessons/:path*"],
};
