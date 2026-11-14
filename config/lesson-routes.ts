// Unknown lesson URLs answer 404. With Cache Components the lesson pages send
// their prerendered shell (status 200) before the page can call notFound(),
// so an unknown track or lesson id streams the not-found page inside a 200.
// next.config.ts turns these rewrites on: an unknown track id, or an unknown
// lesson id within a known track, is rewritten to a path with no page, which
// Next answers with the site's not-found page and a 404 status, before any
// page renders. Ids come from the lesson registry (content/lessons/index.ts)
// when the config loads, so in `npm run dev` a lesson added mid-session
// answers 404 until the dev server restarts.
// Next matches these rewrites without regard to case, so a mixed-case URL
// (/lessons/quick-start/How-You-Win) would pass as known and stream a 200:
// proxy.ts first redirects any lesson URL with a capital letter to lowercase.
// Relative imports only: next.config.ts loads this file without path aliases.
import { rawLessons, rawTracks } from "../content/lessons/index";

/** Where unknown lesson URLs are sent: no page lives here, so Next answers 404. */
export const LESSON_NOT_FOUND_PATH = "/lessons-page-not-found";

/** Static pages inside a track besides its lessons (app/(app)/lessons/[trackId]/done and final). */
const TRACK_PAGES = ["done", "final"];

type Rewrite = { source: string; destination: string };

const escape = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A path pattern for one segment that is none of `ids` (a whole-segment match, so "wait-x" is not let through by "wait"). */
const noneOf = (ids: readonly string[]) => `((?!(?:${ids.map(escape).join("|")})(?:/|$))[^/]+)`;

/** Each track's lesson ids, from the registry (files lib/lessons validates before use). */
export function lessonIdsByTrack(): Record<string, string[]> {
  const tracks = Object.keys(rawTracks as Record<string, unknown>);
  const byTrack: Record<string, string[]> = Object.fromEntries(tracks.map((t) => [t, []]));
  for (const raw of rawLessons as { id?: unknown; track?: unknown }[]) {
    if (typeof raw.id === "string" && typeof raw.track === "string" && byTrack[raw.track]) byTrack[raw.track].push(raw.id);
  }
  return byTrack;
}

/** The rewrites that send unknown track and lesson ids to the 404 page. */
export function unknownLessonRewrites(byTrack: Record<string, string[]> = lessonIdsByTrack()): Rewrite[] {
  const tracks = Object.keys(byTrack);
  if (tracks.length === 0) return [];
  return [
    { source: `/lessons/:trackId${noneOf(tracks)}/:rest*`, destination: LESSON_NOT_FOUND_PATH },
    ...tracks
      .filter((track) => byTrack[track].length > 0)
      .map((track) => ({
        source: `/lessons/${track}/:lessonId${noneOf([...byTrack[track], ...TRACK_PAGES])}/:rest*`,
        destination: LESSON_NOT_FOUND_PATH,
      })),
  ];
}

