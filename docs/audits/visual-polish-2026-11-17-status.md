# Visual polish pass: where every item stands

Status of every item in the owner's polish brief of 17 November 2026 (pasted 2026-11-18; working copy and lead notes in `reports/visual-polish-2026-11-17/brief.md`), after phases 0 to 7, as of 18 November 2026. Main commits: 76440dc (tokens and docs), d9e2700 (Part 1), 5f05794 and 66f3e1b (motion timings, level identity), c666eb6 and b47ed95 (celebrations), 346865b, 2c12499 and fdf394f (home), 74b9125, 3ed0535, 8da39f6, 976734a, ba40cea and 30ecb14 (boards, cheat sheet, My progress, fixes), 56ac2fd (last timings) and the phase 7 commit that adds this file.

**Done** means built the way the brief asked. **Changed** means built a different way; the row says how. **Skipped** means left as it is; the row says why.

The brief compares against `reports/visual-audit-2026-11-16-after/`. That folder was deleted at the owner's request on 2026-11-18. Phase 0 took fresh "before" shots and measurements of the site as it was into `reports/visual-polish-2026-11-17/before/`, and those replace it. The "after" set is in `reports/visual-polish-2026-11-17/after/` under the same names. Per-phase shots of states the script does not reach (quiz feedback, results, final quiz passed, lesson done, board tile hover, cheat-sheet states) are in `after-p34/`, `after-p5/` and `after-p6/`.

## Measurements, before and after

Script: `scripts/audit/visual-measure.cjs`, rebuilt in phase 0 from the method in `docs/audits/visual-2026-11-16.md`. It uses Playwright with reduced motion and scrolls each page once. It then reads the computed style of every visible text element and composites the background behind it. Pages: home, Lessons, a lesson, Quizzes, Boards, the board panel, cheat sheet, My progress, sign-in, Your data and Privacy. Each is measured at 1440x900 and 390x844, guest and signed in: 44 runs. Phase 7 added one measure. For text on a gradient wash, the script composites each colour stop of the wash over the background beneath it and keeps the worst ratio. Before this, text on a gradient was only listed, not measured.

| Measure | Before | After | Target |
|---|---|---|---|
| Font sizes rendered | the 7 steps plus 16px form controls | identical on every page, width and state | unchanged |
| Bungee characters per page | home 53, lessons 74, cheat sheet 62 … | identical on all 44 runs (the results score and lesson-done count are on states the script does not open) | unchanged except the two celebration moments |
| Text-colour roles (nearest token per element, matched by text) | — | unchanged, except the level number badges on Lessons, Quizzes and My progress, `ink` to `on-primary`, because the badge is now filled with its level colour (Part 4) | unchanged |
| Family, size and weight per element (matched by text) | — | unchanged | unchanged |
| Other text changes | — | the footer's new "My progress" link (+1 element everywhere); Boards tier lines reworded (Part 1.2) | — |
| Text below 4.5:1 (3:1 large) on solid backgrounds | 0 | 0 | 0 |
| Text on gradient washes (newly measured) | home 15, board panel 113, lessons 0 elements listed but not measured | home 90, board panel about 122, lessons 2, all measured: 0 below AA. The tightest are the next-lesson card's `ink-muted` line on its yellow wash (4.61:1, needs 4.5) and a cost-tinted "2" inside the cheat sheet's game picture (4.53:1) | 0 |
| Text on pictures (img or video, cannot be measured) | — | 558 elements across the 1440 runs, all game pictures and splash art as before | — |
| Horizontal scroll | none | none | none |

Per-run figures: `after/summary.json` (fields `failures`, `onImage`, `washFailures`) and each `after/<page>-<state>-<width>.json`.

## Checks run in phase 7

- `npm run typecheck`, `npm test` (143 files, 2989 tests) and `npm run lint` pass.
- `npm run check-pages` passes as a guest and signed in (59 pages each).
- **First screen colour or game art** (the `-top.png` shots at both widths, guest and signed in):
  - home (hero glow, splash art, builder picture), Lessons (yellow next-lesson card, level cards): pass.
  - lesson (yellow top glow and progress), Quizzes (yellow level card), Boards (splash tiles), board panel (board picture), cheat sheet (component pictures), My progress (level washes, marker note, pink button): pass.
  - sign-in, Your data and Privacy show only the header's colour stripe, plus a pink link (and sign-in's provider buttons). They are not in the brief's page list and were left as they are. Flagged for the lead.
- **Reduced motion** on home, a quiz (after Check and on the results) and the board panel, at 1440 and 390: no running animations and no element with a non-zero transition. Every final state (score, verdict, panel) shows at once. Shots: `after/rm-*.png`.
- **Merge check across phases** (Skeleton, ProgressBar, GameScreen, SiteFooter): no conflict markers, duplicate keyframes or duplicate rules in `globals.css`. Full-page shots show one footer, one bar per level and one top edge per card. The server HTML of `/boards` and `/cheat-sheet` has the skeleton before the footer and the content streamed after it.

## Part 1: Fix first

| # | Item | Status |
|---|---|---|
| 1.1 | Home: lesson 9 stage list rendered again after the footer | **Changed.** It was not a duplicate: it was React streaming. The stage list's server HTML arrives after the footer and is moved into place, so nothing showed twice on screen. Nothing was removed. On Boards and the cheat sheet the content still streams after the footer in the HTML, but the skeletons keep the footer below the first screen while it loads. |
| 1.2 | Boards tier lines read like rankings | **Done** (d9e2700): "Reliable picks to learn first.", "Solid when the game fits.", and the Niche line from the brief. |
| 1.3 | One footer on every page | **Done** (d9e2700): one brand line, one link row (Lessons, Quizzes, Cheat sheet, Boards, My progress, Your data, Privacy, Terms, Contact; the last three kept per the lead's note), and the Riot disclaimer. The cheat sheet now uses the same footer. |
| 1.4 | Skeletons for Boards and the cheat sheet; content before the footer; content still in the server HTML | **Done** (d9e2700, c0f12da): `ui/Skeleton` blocks shaped like the tiles and sections, with a soft shimmer that is static under reduced motion. See 1.1 for the streaming order. |

## Part 2: The two-layer rule

| # | Item | Status |
|---|---|---|
| 2.1 | Semantic layer unchanged, written into the docs | **Done** (76440dc): `docs/design-system.md` "Two layers" and DESIGN.md. |
| 2.2 | Atmosphere layer (washes 8–20%, AA measured, never a semantic state, reduced motion) | **Done** (76440dc): `wash-*`, `wash-strong-*` and `glow-*` tokens; worst-case pairings in `tests/contrast.test.ts`; measured on the page above. |

## Part 3: Gloss

| # | Item | Status |
|---|---|---|
| 3.1 | Surface highlight (inset cream top line) | **Done** (76440dc): `gloss`. |
| 3.2 | Edge (hairline with a lighter top) | **Done**: part of `gloss`. |
| 3.3 | Three elevation levels; hover lifts 2px | **Done**: resting, hover and overlay shadows; `gloss-lift` fades a shadow layer's opacity instead of animating box-shadow. |
| 3.4 | One curve and three durations, no other timings | **Done** (5f05794, 56ac2fd). Every Tailwind transition uses `duration-fast/base/slow`, the entrances run at 320ms, and the home hero pictures slide in at 320ms (was a 2.6s drift). In the game picture, the star-up, its burst and a trait switching on use 320ms. Three named exceptions, documented in `docs/design-system.md` "Motion": the loading shimmer (1.6s, five times slow); the navigation bar's creep (kept long because it follows the network, not a gesture); the gold float in the practice shop (900ms, so the number can be read). `--animate-rise` was already on the slow duration when phase 7 started. |
| 3.5 | Primary button shine sweep once per hover | **Done** (76440dc). |
| 3.6 | Focus ring softened with a faint glow | **Done** (76440dc). |
| 3.7 | Animate transform and opacity only; no layout shift | **Done** for the polish work. Pre-existing layout shifts are listed below. |

## Part 4: Level identity

| # | Item | Status |
|---|---|---|
| 4.1 | Level sections: wash, 3px top edge, filled number badge, faint texture | **Done** (66f3e1b, 976734a) on Lessons, Quizzes and My progress. The top edge is an inset bar clear of the rounded corners. |
| 4.2 | Progress bars in the level colour, for guests too, with a sheen on growth | **Done** (66f3e1b, 30ecb14): `ui/ProgressBar`, 0 on the server, grows after hydration, one sheen per growth. Shown on Lessons, the next-lesson card, Quizzes, My progress and lesson done pages. |
| 4.3 | Lesson pages: ambient level glow at the top; accent top edge on the lesson card | **Changed.** The glow is done. Lessons have no card around them, so the level's accent is a short bar above the title instead. |
| 4.4 | "Your next lesson" and "Up next": stronger wash plus the 2px yellow ring | **Done** (66f3e1b). |

## Part 5: Page by page

| # | Item | Status |
|---|---|---|
| Home | Hero yellow/pink glow; glossy builder; picked component glows; result animates in | **Done** (346865b). |
| Home | "How it works" previews: gloss and washes (yellow, sky, green, pink); fade up on scroll | **Changed** (2c12499, fdf394f). Step 2's sky wash sits inside the practice picture rather than around it, so the board stays readable. The other three are as asked. |
| Home | Tinted section bands | **Done** (2c12499). |
| Home | Duotone SVG icons on the four feature cards | **Done** (2c12499), drawn for this site. |
| Home | Closing band yellow glow; lesson 1 stages as a small animated path | **Done** (2c12499). |
| Quizzes and lessons | Correct: green pulse and tick drawing; wrong: gentle orange shake; static under reduced motion | **Done** (c666eb6, 30ecb14): plays only on a check made now. |
| Quizzes and lessons | Results score counts up in Bungee over a level wash; burst on a perfect score | **Done** (c666eb6): `ui/Celebrate`. |
| Quizzes and lessons | Final quiz passed: "Passed" stamp | **Done** (c666eb6). |
| Quizzes and lessons | Lesson complete: burst, count-up, bar filling, next-lesson card | **Done** (c666eb6): `lesson/LessonDone`. |
| Boards | Tiles: gloss, lift, art zoom 1.03, glow by damage type | **Done** (74b9125, 3ed0535). |
| Boards | Panel: darkened splash band behind the header; slides in at the slow duration | **Done** (74b9125, 3ed0535; band contrast checked). |
| Cheat sheet | Duotone icons per quick-jump section | **Removed** (owner 2026-11-18: no icons in the cheat-sheet nav). |
| Cheat sheet | Recipes: picked component glows, finished items light up, result animates | **Done** (74b9125): `guide/RecipePicker`. |
| Cheat sheet | Unit cards: thin border in the cost colour | **Done** (74b9125). |
| Cheat sheet | The screen: selected part gets a soft glow outline | **Done** (74b9125). |
| My progress | Level rows: washes and accent bars | **Done** (66f3e1b, ba40cea). |
| My progress | Coaching grade letters: soft wash per grade | **Done in code, not checked on screen** (66f3e1b, `paper/grades.ts`). Only invited testers see coaching, and there is no tester account in the dev database. The tester `CoachingPeek` on home was **skipped**: its marker text cannot sit on a wash. |
| My progress | Soft glow behind the tactician avatar | **Done in code, not checked on screen** (66f3e1b, `matches/ProfileHeader`). Same reason: it shows only for a linked Riot ID. |

## Part 6: Smooth and efficient

| # | Item | Status |
|---|---|---|
| 6.1 | Home and Boards keep their mobile Lighthouse score; CLS 0; LCP no worse | **Home met; Boards not reliably met** (see "Lighthouse after (live)"): home 95 to 95, CLS 0 everywhere, LCP level within noise. Boards: 96 before, 93 after the pass, 94 after the follow-up (its runs 93, 96 and 94). An A/B of the same builds found no extra main-thread work from the polish, so the drop is not traced to a code change (see the follow-up below). The baseline is in `reports/visual-polish-2026-11-17/lighthouse-before.json` (live, mobile, median of 3): home 95, LCP 2875ms, CLS 0; Lessons 100, LCP 1065ms; Boards 96, LCP 2721ms, CLS 0. |
| 6.2 | INP under 200ms on the item builder, quiz options and board panel | **Item builder and quiz options: met.** **Board panel: budget not met, unchanged from before** (200–410ms in phase 6, the same as the baseline). The first open loads the panel's code and data. Making it faster is separate work, not polish. |
| 6.3 | CSS gradients and inline SVG only; no new raster images; no animation library | **Done**. |
| 6.4 | `will-change` only during an animation | **Done** (`progress-fill[data-sheen]`). |
| 6.5 | `content-visibility: auto` on long cheat-sheet sections, if anchor jumps still work | **Changed** (3ed0535): only on "New in this set" and "The screen". On the other sections, anchor jumps and search scrolls landed in the wrong place. |
| 6.6 | Reduced motion: every motion becomes an instant state change | **Done**; spot-checked in phase 7 (above). |

## Guardrails

| Item | Status |
|---|---|
| Text colours, type scale, buttons, badges unchanged; no new fonts | **Done**: measured above. The only role change is the filled level badges (Part 4). |
| Washes and glows measured, AA kept; atmosphere tokens in `tests/contrast.test.ts` | **Done**: 0 failures on solid backgrounds and on washes. |
| No change to lesson content, progression, scoring or data | **Done**. |

## Lighthouse after (live)

First run on 18 November 2026 against the live site after the deploy of `main` 9c20a1e, results in `reports/visual-polish-2026-11-17/lighthouse-after.json`. Follow-up run the same evening after the deploy of aa14616 (the three performance commits below), results in `reports/visual-polish-2026-11-17/lighthouse-after-fix.json`. Same method as `lighthouse-before.json`: `npx lighthouse`, default mobile preset with simulated throttling, Playwright's Chromium, median of 3 runs per page. In the follow-up, another session was running Lighthouse on the same machine, so only runs with no other Lighthouse run active count, except on home, which never got a quiet run (its numbers held steady anyway).

| Page | Before (score / LCP / CLS / TBT) | After, 9c20a1e | After follow-up, aa14616 | Budget |
|---|---|---|---|---|
| Home | 95 / 2875ms / 0 / 0ms | 95 / 2929ms / 0 / 34ms | 95 / 2865ms / 0 / 9ms | Score met (same). CLS met. LCP level |
| Lessons | 100 / 1065ms / 0 / 30ms | 100 / 1108ms / 0 / 51ms | 100 / 1064ms / 0 / 36ms | No score budget; CLS 0; LCP level |
| Boards | 96 / 2721ms / 0 / 86ms | 93 / 2734ms / 0 / 176ms | 94 / 2728ms / 0 / 155ms (runs 93, 96, 94) | **Score not reliably met.** CLS met. LCP level |
| Cheat sheet | 83 / 4366ms / 0 / 88ms | 86 / 3780ms / 0 / 160ms | 85 / 4066ms / 0 / 89ms | No score budget; CLS 0 |

### Follow-up: why Boards dropped (18 November 2026)

- **No code cause found.** Local production builds of d9e2700 (before the pass) and HEAD were compared under the same Lighthouse settings, interleaved, 7 runs each. JavaScript grew by 3 KB, the page by 2%, and main-thread work (script, style and layout) was the same within noise. Home measured the same on both builds. A live A/B of the 9c20a1e deployment against production gave the same spread on both (scores 92 to 99).
- **What moves the Boards score is run-to-run spread on this machine.** With simulated throttling, Lighthouse multiplies the main-thread time it observes. That makes blocking time sensitive to machine load, and on Boards one task (the tile grid hydrating, about 140 to 190ms) sits far over the 50ms line. The LCP element on phones is the intro text, and its time is bimodal: about 1.2s in some runs (score 99) and about 2.7s in others (score 93 to 96), before and after the pass alike. The earlier "new client-side work on load" explanation was not confirmed.
- **Headroom shipped anyway (no change to look or text):** 06eeb45 keeps the tiles' in-view entrance state on the section as a `data-reveal` attribute read by CSS, so the tiles no longer render twice more right after load. c9a28fc loads the first two tiles' art eagerly at high priority (it helps where a tile is the LCP, at desktop widths; on phones the LCP is text) and moves the panel splash from an unconfigured quality 60 to 75. aa14616 drops the unused splash URL from tile faces, about 70 KB less HTML.
- **What would move Boards next:** the intro text's late paint (LCP 2.7s in the slow runs) and the single tile-grid hydration task. Both were there before the pass.

## Problems that were already there (found during this pass, not fixed)

- Quizzes, signed in: CLS about 0.11–0.15. The recommended level opens late and pushes the page down.
- Lesson pages: CLS about 0.03. The footer paints first and the lesson then pushes it down.
- Quizzes at 390: CLS 0.016 from the "Up next" badge.
- Cheat sheet: opening a `#word-…` link on a fresh load does not scroll to the word.
- Sign-in, Your data and Privacy have no moment of colour or game art on the first screen beyond the header stripe (see "Checks run in phase 7").
- The footer link row at 390px wraps so that "Contact" sits alone on the last line.
