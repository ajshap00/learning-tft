# Weekly patch-update routine

A Claude cloud routine ("Learning TFT weekly patch update") runs this every Wednesday at 15:00 UTC (10am Eastern), the day after Riot's usual Tuesday patch. TFT patches ship every 2 weeks. Owner rule (2026-11-19): update the site to each new patch in every place it applies; push live directly unless a conflict arises, then open a pull request and wait for review.

Read first and follow: `CLAUDE.md`, `docs/code-map.md`, `docs/new-set-runbook.md`, `docs/content-review.md`.

## 1. Detect

- Read `data/sets/current.json` and `config/patches.ts`.
- Find the live patch from Riot's official TFT patch notes (teamfighttactics.leagueoflegends.com) and MetaTFT's public set lookup (URL in `scripts/fetch-set-data.mjs`).
- The site already has the live patch: skip to step 5 (board refresh) only. Change nothing else.

## 2. New set

The live patch is a new set number (for example 19.1 while the site is on set 18): do not switch sets. A set switch needs hand-made data (`docs/new-set-runbook.md`). Open a pull request titled "New set N is live: switch needed" (with the PBE or live files fetched by `npm run fetch-set-data -- N --no-current` if useful) and stop.

## 3. Same-set patch: full update, on a branch

1. `npm run fetch-set-data -- <set>`. When the game files lag the live patch, use the MetaTFT override (owner, 2026-11-19; see `CLAUDE.md` and `scripts/fetch-set-data.mjs`), and run the patch-notes checker against the new patch's notes: every unit, trait, item and augment change in Riot's notes must match `set-details.json`. Write the note facts in our own words.
2. Set `current.json` `patch`; make sure `config/patches.ts` lists the patch with its real start date, and the next patch 2 weeks later if Riot has announced it.
3. Update hand-made data the patch touches: `data/rules.json`, `data/levelling.json`, `data/sets/<set>/` hand-made files (item effects, number review, board notes, unit profiles, formation intents, augment examples, advanced quiz, set notes), `data/hero-rounds/<patch>.json` (see `lib/hero-rounds/load.ts`), `data/sets/art-focus.json`.
4. `npm run fetch-meta-boards -- <set>`, following its own guards; `npm run audit-stage-boards`. The new stats also refresh the Boards page's Meta row (the 5 Strong boards with the best average place, `config/boards.ts` `BOARD_META`; tiers from `BOARD_STRENGTH`); it hides until the saved patch matches `current.json`.
5. `npm run review-content`; re-check flagged content against the new data. Update `verified` stamps only for what was checked. Blind-solve any strategic answer that could change (a fresh subagent that never sees the key; `docs/content-review.md`). Owner-fixed answers stay.
6. `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`. A check that cannot run only for lack of a secret in the cloud (database, Riot key) is noted, not a conflict.

## 4. Conflict or push

A conflict is any of:
- a failing check
- a patch-notes line that does not match the data
- a blind solve that disagrees with the key
- a fetch guard that trips
- missing or contradictory sources
- anything needing an owner decision

- **No conflict:** merge to `main`, `git push origin main` (this releases the site). Commit messages are clear and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Conflict:** push the branch, open a pull request titled "Patch X update: needs review" listing each conflict in plain words, and do not touch `main`.

## 5. Weekly board refresh (no new patch)

Owner rule (2026-11-19): board stats refresh every week, also mid-patch, so hotfixes and meta shifts reach the Boards page.

1. On a branch: `npm run fetch-meta-boards -- <set> --refresh` (`--refresh` fetches again even though this patch's copies are saved), following its own guards; `npm run audit-stage-boards`.
2. Nothing in `data/sets/<set>/meta-boards.json` or `unit-items.json` changed: delete the branch. End with "No new patch (site on X); board stats unchanged".
3. Otherwise: run the checks in step 3.6 and decide as in step 4 (the pull request title is "Board refresh X: needs review"). A board that is new in the data and has no entry in `meta-boards-owner.json` (no nickname, difficulty or emblem ruling) is not a conflict: list it in the report so the owner can add one.

End with a short plain report: patch, what changed, what was pushed or why a PR was opened.
