/**
 * Patch calendar for the comp-stats sample (milestone 4b). Riot's match data
 * has no patch (game_version is a placeholder), so a game's patch is worked
 * out from when it was played.
 *
 * Dates are from Riot's patch schedule (support.riotgames.com, "Patch
 * Schedule: Teamfight Tactics", read 2026-11-13). Riot says patches release on
 * a Wednesday Pacific time without an hour, so each start is midnight Pacific
 * on the listed day, and the first PATCH_BOUNDARY_BUFFER_MS after it are
 * marked as a boundary and left out of the stats.
 *
 * Edit by hand at every patch, after checking the live game. 18.7 is left out
 * on purpose: Riot's schedule lists it from 2026-11-11, but the live game is
 * still 18.6 (owner, 2026-11-13). Add it with its real date once it ships.
 *
 * Which patch is current is not worked out from this list (it holds a future
 * set's first patch, and a scheduled patch can slip): data/sets/current.json
 * says it, read through `currentPatch()` in lib/sets, and this list gives
 * each patch's start date. A test checks the current patch is listed here.
 */

export type PatchStart = {
  set: number;
  patch: string;
  /** ISO time with offset (midnight Pacific on the scheduled day). */
  startsAt: string;
};

export const PATCH_CALENDAR: readonly PatchStart[] = [
  { set: 18, patch: "18.1", startsAt: "2026-08-26T00:00:00-07:00" },
  { set: 18, patch: "18.2", startsAt: "2026-09-10T00:00:00-07:00" },
  { set: 18, patch: "18.3", startsAt: "2026-09-23T00:00:00-07:00" },
  { set: 18, patch: "18.4", startsAt: "2026-10-07T00:00:00-07:00" },
  { set: 18, patch: "18.5", startsAt: "2026-10-21T00:00:00-07:00" },
  { set: 18, patch: "18.6", startsAt: "2026-11-04T00:00:00-08:00" },
  { set: 19, patch: "19.1", startsAt: "2026-12-01T00:00:00-08:00" },
];

/** Games this soon after a patch's listed start may be from either patch. */
export const PATCH_BOUNDARY_BUFFER_MS = 24 * 60 * 60_000;
