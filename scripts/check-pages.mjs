#!/usr/bin/env node
/**
 * Renders every page against a running dev server and fails when one shows a
 * server error inside a 200 page (React's "Functions cannot be passed directly
 * to Client Components", Next's "Application error", or an error digest),
 * which status codes alone do not catch.
 *
 *   npm run dev            (in another terminal)
 *   npm run check-pages    [base URL, default http://localhost:3000]
 *
 * Pages: /, /lessons, /cheat-sheet, /boards, /quizzes, /matches, /link, /sign-in, /your-data, /privacy, /terms, /contact, /settings, every
 * track page (with its finish page and final quiz) and lesson in content/lessons, and the first stored game page when /matches lists one.
 * Unknown lesson and track URLs must answer 404 (config/lesson-routes.ts).
 * A guest cookie is sent when LTFT_GUEST is set, and a sign-in session cookie
 * when LTFT_SESSION is set (signed-in pages; make a test session with
 * `node scripts/dev-session.mjs`). Profile, /link and game pages show their
 * content only to a session whose email is on RIOT_TESTERS; anyone else gets
 * the private-test notice, so no game page is found to check.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const cookies = [
  process.env.LTFT_GUEST && `ltft_guest=${process.env.LTFT_GUEST}`,
  process.env.LTFT_SESSION && `authjs.session-token=${process.env.LTFT_SESSION}`,
].filter(Boolean);
const headers = cookies.length ? { cookie: cookies.join("; ") } : {};

const BAD = [
  "Functions cannot be passed directly to Client Components",
  "Application error",
  "Unhandled Runtime Error",
  'digest":"',
  "data-next-error-digest",
  "NEXT_HTTP_ERROR",
];

function lessonPaths() {
  const dir = path.join(root, "content", "lessons");
  const tracks = Object.keys(JSON.parse(readFileSync(path.join(dir, "tracks.json"), "utf8")));
  return tracks.flatMap((track) => [`/lessons/${track}`, `/lessons/${track}/done`, `/lessons/${track}/final`, ...trackLessons(dir, track)]);
}

function trackLessons(dir, track) {
  let files = [];
  try {
    files = readdirSync(path.join(dir, track)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  return files.map((f) => `/lessons/${track}/${JSON.parse(readFileSync(path.join(dir, track, f), "utf8")).id}`);
}

async function check(route) {
  const response = await fetch(base + route, { headers, redirect: "follow" });
  const html = await response.text();
  const found = BAD.filter((marker) => html.includes(marker));
  return { route, status: response.status, found, html };
}

// Pages that must answer 200 (a 404 here is a broken link target, not just a missing page).
const MUST_EXIST = ["/lessons", "/privacy", "/terms", "/contact"];
const routes = ["/", ...MUST_EXIST, "/cheat-sheet", "/boards", "/quizzes", "/matches", "/link", "/sign-in", "/your-data", "/settings", ...lessonPaths()];
let failed = 0;
for (const route of routes) {
  const result = await check(route);
  if (route === "/matches") {
    const match = /href="(\/matches\/[A-Za-z0-9_]+)"/.exec(result.html)?.[1];
    if (match) routes.push(match);
  }
  const bad = result.status >= 500 || result.found.length > 0 || (MUST_EXIST.includes(route) && result.status !== 200);
  if (bad) failed++;
  console.log(`${bad ? "FAIL" : "ok  "} ${result.status} ${route}${result.found.length ? `  (${result.found.join("; ")})` : ""}`);
}
// Unknown ids: a real 404 status, not the not-found page streamed inside a 200.
const MISSING = ["/lessons/decisions/wait-x", "/lessons/decisions/final-x", "/lessons/decisions/Wait-X", "/lessons/no-such-track", "/lessons/no-such-track/no-such-lesson"];
for (const route of MISSING) {
  const { status } = await check(route);
  const bad = status !== 404;
  if (bad) failed++;
  console.log(`${bad ? "FAIL" : "ok  "} ${status} ${route}  (expects 404)`);
}
// Known pages with capital letters: a permanent redirect to the lowercase URL (proxy.ts).
const [trackPath, , finalPath, lessonPath] = lessonPaths();
const shout = (route) => route.replace(/^\/lessons\/(.+)$/, (_, rest) => `/lessons/${rest.toUpperCase()}`);
const MIXED_CASE = [shout(trackPath), shout(finalPath), shout(lessonPath)];
for (const route of MIXED_CASE) {
  const response = await fetch(base + route, { headers, redirect: "manual" });
  const location = new URL(response.headers.get("location") ?? "/", base).pathname;
  const bad = response.status !== 308 || location !== route.toLowerCase();
  if (bad) failed++;
  console.log(`${bad ? "FAIL" : "ok  "} ${response.status} ${route}  (expects 308 to ${route.toLowerCase()})`);
}
const total = routes.length + MISSING.length + MIXED_CASE.length;
console.log(failed ? `\n${failed} of ${total} pages show an error.` : `\nAll ${total} pages render as expected.`);
process.exit(failed ? 1 : 0);
