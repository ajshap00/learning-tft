# Visual design audit: where every item stands

Status of every item in the visual design audit of 16 November 2026 (`docs/audits/visual-2026-11-16.md`; working copy `reports/visual-audit-2026-11-16.md`), after phases P1 to P6 (commits e3073e1, ec4dfcd, f3c5c30, 62fb37b, d3dec7a, 8b0b0e4 and this one), as of 17 November 2026.

**Done** means fixed the way the audit or the owner's decisions of 16 November asked. **Changed** means fixed in a different way; the row says how. **Skipped** means left as it is; the row says why.

## Measurements, before and after

Same script and method as the audit (Playwright, reduced motion, every page scrolled once, computed styles of every visible text element, backgrounds composited). Run at 1440x900 and 390x844, guest and signed in, plus the quiz feedback, quiz results and board panel states. New screenshots are in `reports/visual-audit-2026-11-16-after/` (same names as the audit's).

| Measure | Before (audit) | After | Target |
|---|---|---|---|
| Font sizes rendered, site-wide | 16: 11, 12, 13, 14, 16, 18, 20, 24, 30, 31.98, 36, 46.4, 48, 57.6, 60, 63.36px | 11: 12, 14, 16, 18, 20, 24, 30, 36, 40, 48, 64px | The 7 steps plus 16px form controls |
| Of those, off the scale | 11, 13, 16 (text), 31.98, 46.4, 57.6, 60, 63.36px | none. The 10 values are the 7 steps at both widths (display 64/40, h1 48/36, h2 30/24, h3 20, body 18, small 14, micro 12). 16px is only the cheat sheet's field-styled "Find a unit" and "Find a word" buttons and the search inputs | met |
| Home: font sizes | 13 | 8 at 1440, 7 at 390 | fewer |
| Home: family/size/weight combinations | 22 | 15 at 1440, 16 at 390 | fewer |
| Home: Bungee characters | 103 | 53 | Bungee only for wordmark, headline, big numbers, grade letters |
| Bungee jobs | 8 (wordmark, hero headline, CTA label, step numbers, level names, Lessons/Quizzes titles, "FINAL QUIZZES", footer name) | wordmark, hero headline, big numbers (step numbers, lesson numbers, sheet counts and the score, cheat-sheet figures), grade letters; plus three small extras: the account initial, the "+"/"=" signs in the home recipe picture and the "Lvl" label in the shop-odds picture | met (extras are numerals or game pictures) |
| Accent hues in text, home | 5 (yellow, sky, orange, pink, green) | 3: yellow (headline line 2, step numbers, one item callout), sky (glossary words in the lesson peek), pink (one link) | one role per colour |
| Accent hues, Lessons / Quizzes hub | 4 | 3: yellow, sky, orange, only as the level name beside its dot at body size (owner decision 1), plus yellow "Up next" | met |
| Accent hues, My progress | 5 | 4: marker (teacher's note), and the three level names beside their dots | met |
| Accent hues, quiz feedback / results | yellow, orange, sky, green in one answer view | feedback: orange (try again), green (answer), yellow ("Next game:"), pink (Review link); results: yellow (score), orange (misses), green (right) | met |
| Accent hues, Boards / board panel | 3 / many chip colours | 0 / green (Strong) and yellow (Carry) | met |
| Text below 4.5:1 (3:1 large) | none in real text; "›" separators 3.69:1, one "0" 3.82:1, faded options 4.55:1 | none on any page or state | none |
| Hero main button | 435x80, 30px Bungee | 56px tall, Bricolage 800 20px, pink primary; "Browse all lessons" secondary, 56px | 56px |
| Horizontal scroll at 390 | none | none | none |

## Top 10

| # | Item | Status |
|---|---|---|
| 1 | Too many colour roles | **Done.** One role per colour (P1 tokens). Home step numbers all yellow (P3). Levels only as a small dot plus the name at body size (P3, P4, P5). Difficulty: warm-grey dots plus the word (P4, P5). "Question N of M" muted and the "?" tile neutral (P4). Sky only for glossary words and real-game notes. |
| 2 | Too many type styles | **Done.** Seven-step scale as tokens (P1); off-scale sizes, arbitrary `text-[...]` and weight 600 swept in P2 to P5; last 16px text (guest prompt, sheet links, practice-screen tabs and lines, sheet rows, sync button) and the 12px sheet labels moved onto the scale in P6. Bungee limited as measured above. |
| 3 | Oversized hero button | **Done.** `Button size="lg"` (P3); `xl` deleted. P6 made `lg` exactly 56px in every style at the source and removed the hero's padding overrides. The round's "Check my build" is secondary, so "Start learning" is the one primary (P6, lead decision). |
| 4 | Guest header: Profile and pink Sign in | **Done.** "My progress" everywhere; Sign in muted like the nav links; no 16px corner shift (P2). |
| 5 | Three page-header builds | **Done.** Every page on `PageHeader` (P2, P4, P5). Quiz and final-quiz results headings use it at `size="h2"` with focus management (P6). Docs contradiction removed (P1). |
| 6 | Seven button looks | **Done.** Four styles (P1). Practice buttons and "Start a mixed quiz" secondary with a level dot (P4). Teacher's-note button pink primary (P5). Provider buttons equal secondary with Google and Discord marks (P5). |
| 7 | Hero layout and art | **Done.** Text column centred against the round card; two pictures outside the text column at 40%, none below 1024px; tick inline (P3). |
| 8 | Stripe and loading bar | **Changed.** Kept the four-accent top stripe (owner decision 8) rather than removing it; removed the closing section's second stripe; loading bar is a 3px yellow bar under the header (P2). |
| 9 | Quiz keeps the page header | **Done.** PageHeader shows over the hub only; results title is the h1 at h2 size and the score is the biggest element (P4, P6). |
| 10 | Long intros and dense panels | **Done.** Boards intro one line plus the cheat-sheet pointer; Fast 8/Reroll in "What do the labels mean?" (`boards/BoardLabelsHelp`, on /boards and, since P6, on home in place of the stand-in); phone panel folds "When to play it" and priority rows (P5). **Changed:** the panel keeps its order (board first, then When, items, traits) rather than leading with Build steps; Positioning already leads. |

## Homepage claims

| Claim | Status |
|---|---|
| Busy background art | **Done** (see #7). |
| Too many fonts | **Done** (styles, see #2; families were already fine). |
| Too many accent colours | **Done** (see #1). |
| Profile / Sign in for guests | **Done** (see #4). |
| Oversized START LEARNING | **Done** (see #3). |
| Hero columns misaligned | **Done** (see #7). |
| Faint nav, no active state | **Done.** Audit refuted it; P2 still added the `line-strong` underline preview on hover and focus. |
| Unclear top stripe | **Changed** (see #8). |
| No Riot disclaimer | No action: refuted by the audit; the disclaimer stays on every page. |

## Contrast notes

| Item | Status |
|---|---|
| "›" trait separators 3.69 / 3.72:1 | **Done.** Full `ink-muted` (P2). |
| "0" shop-odds pip 3.82:1 | **Done.** `ink-muted`, no opacity (P2). |
| Faded quiz options 4.55:1 | **Done.** `ink-muted` instead of 50% opacity (P2). |
| Text on trait-badge pictures | **Skipped.** Game pictures; read clearly; not measurable automatically. |

## Places that break the system (system list)

| # | Item | Status |
|---|---|---|
| 1 | Hero CTA in Bungee at 80px | **Done** (P3, P6). |
| 2 | Bungee page titles and "FINAL QUIZZES" | **Done.** PageHeader; Final quizzes band title Bricolage h2 (P2, P4). |
| 3 | Level names as large coloured Bungee headings | **Done.** Dot plus name at body size (P4, P5). |
| 4 | Home step numbers in four colours | **Done.** All yellow (P3). |
| 5 | Coloured-edge mixed-quiz button; track-coloured practice buttons | **Done.** Secondary with a level dot (P4). |
| 6 | Yellow "Start the first lesson" on My progress; avatar/eyebrow header | **Done.** Pink primary; standard PageHeader, eyebrow dropped, tactician strip under it (P2, P5). |
| 7 | Green/sky/orange difficulty; orange "Hard" | **Done.** Warm-grey dots plus word (P4, P5). |
| 8 | Pink "Sign in" | **Done** (P2). |
| 9 | `sunken` top-level panels | **Done.** Final quizzes band, "What we fetch from Riot" and sign-in panels are cards (P4, P5; P6 put the folds on `ui/Disclosure`). "Why not the others" stays a sunken well inside the feedback card, which the rule allows. |
| 10 | 11px and 13px text | **Done.** None rendered (P3, P5). |
| 11 | Two searches on the cheat sheet | **Skipped.** "Find a finished item" is a filter inside the recipe tool, not a second page search, and the owner's brief did not ask to merge them. |
| 12 | "›" separators below 4.5:1 | **Done** (P2). |

## By page

| Page | Item | Status |
|---|---|---|
| Header/footer | Footer links wrap 2 per row | **Done.** One row (P2). |
| Header/footer | Footer name in Bungee | **Done.** Bricolage 800 (P2). |
| Header/footer | 16px right-edge shift | **Done** (P2). |
| Header/footer | Faint nav hover | **Done.** `line-strong` underline preview (P2). |
| Header/footer | Pink Sign in in phone menu | **Done.** Muted (P2). |
| Home | Step numbers with dashes, one colour | **Done.** One colour (P3); the dash stays. |
| Home | Dead space under hero text | **Done** (P3). |
| Home | Captions 13-14px | **Done.** 14px minimum (P3). |
| Home | "Boards to aim for" subtitles uneven | **Done.** The home tiles are the Boards page's `boards/CompCard`, whose words are pinned to the tile's bottom edge: a two-line name grows upward, so the style and difficulty lines sit at the same height on every tile. |
| Home | Closing headline in Bungee | **Done.** Bricolage h2 (P3). |
| Lessons | Uneven level-column rules | **Done.** Rules start at the number tile, all equal (P4). |
| Lessons | Three highlight signals on one card | **Done.** One 2px yellow ring plus "Up next"; no "You are here" pill (P4). |
| Lesson | Three progress systems | **Done.** Lesson bar merged into the breadcrumb ("Lesson 3 of 9") (P4). |
| Lesson | "Read more" looks like a step | **Done.** A link under each step (P4). |
| Quizzes | Page header during quiz | **Done** (see #9). |
| Quizzes | Locked chips beside coloured level names | **Done.** Neutral badges, level as dot plus name (P4). |
| Quizzes | Four accents in one answer view | **Done** (P4; measured above). |
| Quizzes | Faded options borderline | **Done** (P2). |
| Cheat sheet | Focused search covers "Units" | **Done.** The links step aside instead (P5, owner decision 9). |
| Cheat sheet | Shop-odds table 13px at 390 | **Done.** 14px, comfortable at 390 (P5). |
| Boards | Dense board panel, many chip styles | **Done.** `ui/Badge` rules, neutral stage dots and When halves, phone folds (P5). |
| My progress | Report card and testers card widths differ | **Done.** One column; tester notice a small line under the report card (P5). |
| My progress | "Riot-powered coaching…" as biggest heading | **Done.** Small note (P5). |
| My progress | Teacher's note in Itim | No action: owner decision, kept. |
| Sign in | Title and card tops; empty right side | **Done.** PageHeader, then one grid row with tops aligned (P5). |
| Sign in | No primary, no logos | **Changed.** Logos added on equal secondary provider buttons; still no primary: owner decision 6 asked for equal secondary provider buttons. |
| Sign in | "What we fetch from Riot" as a sunken bar | **Done.** A card fold (P5), now `ui/Disclosure` (P6). |
| 404 | Links to Lessons and Cheat sheet | **Done** (P2). |
| Loading | Loading bar shares the stripe's edge | **Done** (see #8). |

## Proposed system

| Part | Status |
|---|---|
| Fonts | **Done** (see #2). |
| Type scale (7 steps) | **Done.** Tokens in `app/globals.css`. Some places still use Tailwind's named sizes that equal a step (`text-lg` 18, `text-2xl` 24, `text-4xl`/`5xl` 36/48 for sheet numbers); they render on the scale but are not yet written as the tokens. |
| Palette, one role per colour | **Done** (P1 to P5). |
| Spacing scale; remove `gap-[3px]`, `mt-[0.55em]` | **Done** (P1). |
| Button | **Done.** Four styles, md 48px and lg 56px exactly in every style (P1, P6). |
| Card | **Done.** One padding, 2px yellow highlight, `Well` for sunken boxes (P1). |
| Badge | **Done.** One 24px pill, neutral or status (P1). |
| Disclosure (P6 addition) | `ui/Disclosure`, native `<details>` in a card or quiet look, replaced the hand-built folds ("What we fetch from Riot", "What this grade can't see", "Results summary", "What do the labels mean?" and the home stand-in). Other `<details>` with their own look (glossary groups, New words, picture folds, "Why not the others", "How quiz grades work", "And N more") and the button-driven `ui/Collapse` folds are unchanged. |
