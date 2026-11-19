---
name: Learning TFT
description: A game show you are coached through. Lessons are a course you follow; every game comes back as a marked test paper with a private coaching grade.
colors:
  paper: "#121113"
  surface: "#1c1b1e"
  raised: "#29272b"
  sunken: "#0b0a0c"
  line: "#2f2d32"
  line-strong: "#5b575f"
  ink: "#f7ead8"
  ink-muted: "#b4aaa4"
  primary: "#ff4d73"
  primary-strong: "#e8386a"
  primary-tint: "#3b1423"
  on-primary: "#17101a"
  accent: "#ffca2c"
  accent-strong: "#f0b514"
  accent-deep: "#a87a06"
  accent-tint: "#35290c"
  on-accent: "#17101a"
  correct: "#27d17f"
  correct-tint: "#0e2f20"
  sky: "#37b6e6"
  sky-tint: "#0d2a38"
  retry: "#ff9548"
  retry-tint: "#3a200f"
  marker: "#ff6b84"
  level-1: "#ffca2c"
  level-1-tint: "#35290c"
  level-2: "#37b6e6"
  level-2-tint: "#0d2a38"
  level-3: "#ff9548"
  level-3-tint: "#3a200f"
  grade-s: "#e6b856"
  grade-s-tint: "#2e2410"
  grade-a: "#45d08a"
  grade-a-tint: "#0f2c1d"
  grade-b: "#c6d0da"
  grade-b-tint: "#22272c"
  grade-c: "#c99b6b"
  grade-c-tint: "#2c2116"
  grade-d: "#ff6b84"
  grade-d-tint: "#3b1423"
  focus: "#ffca2c"
typography:
  display:
    fontFamily: "Bungee, Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.5rem, 6vw, 4rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.01em"
  h1:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem (3rem from 640px)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontVariation: "'opsz' 72"
  h2:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem (1.875rem from 640px)"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontVariation: "'opsz' 72"
  h3:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
    fontVariation: "'opsz' 14"
  small:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  micro:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.4
  number:
    fontFamily: "Bungee, Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1
  hand:
    fontFamily: "Itim, Comic Sans MS, cursive"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.375
  marker:
    fontFamily: "Permanent Marker, Itim, cursive"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1
rounded:
  small: "6px"
  control: "14px"
  card: "20px"
  pill: "9999px"
spacing:
  tile-gap: "12px"
  tile-gap-wide: "16px"
  gutter: "20px"
  gutter-wide: "32px"
  card: "16px"
  card-wide: "24px"
  panel-wide: "32px"
  section: "64px"
  section-wide: "96px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    fontWeight: 800
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.primary-strong}"
  button-primary-lg:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    typography: "{typography.h3}"
    fontWeight: 800
    padding: "16px 32px"
    height: "56px"
  button-advance:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-advance-hover:
    backgroundColor: "{colors.accent-strong}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    border: "1px solid {colors.line-strong}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.surface}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-quiet-hover:
    textColor: "{colors.ink}"
  button-disabled:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card} ({spacing.card-wide} from 640px)"
  card-highlight:
    ring: "2px {colors.accent}"
  well:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "16px"
  school-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-wide}"
  text-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
    height: "56px"
  nav-link:
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "48px"
  nav-link-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  badge-neutral:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  badge-correct:
    backgroundColor: "{colors.correct-tint}"
    textColor: "{colors.correct}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  badge-retry:
    backgroundColor: "{colors.retry-tint}"
    textColor: "{colors.retry}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  badge-accent:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent}"
    typography: "{typography.micro}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  grade-tile-s:
    backgroundColor: "{colors.grade-s}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-a:
    backgroundColor: "{colors.grade-a-tint}"
    textColor: "{colors.grade-a}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-b:
    backgroundColor: "{colors.grade-b-tint}"
    textColor: "{colors.grade-b}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-c:
    backgroundColor: "{colors.grade-c-tint}"
    textColor: "{colors.grade-c}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-d:
    backgroundColor: "{colors.grade-d-tint}"
    textColor: "{colors.grade-d}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-lg:
    rounded: "{rounded.card}"
    size: "80px"
  lesson-row:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
  lesson-row-current:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
  hub-panel:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "28px"
  choice-tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "12px 16px"
  choice-tile-picked:
    backgroundColor: "{colors.raised}"
  choice-tile-tried:
    backgroundColor: "{colors.retry-tint}"
  choice-tile-right:
    backgroundColor: "{colors.correct-tint}"
  marquee-sign:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "48px"
---

# Design System: Learning TFT

Updated 2026-11-16 (visual audit, phase 1): one seven-step type scale, one role per colour, four button styles, one card and one badge. Updated 2026-11-18 (owner's polish brief, phase 2): two layers (strict semantic, free atmosphere), the gloss finish, one motion curve with three durations, and celebration motion. Where a page still differs, `docs/design-system.md` ("One role per colour") lists it with the phase that moves it.

## Overview

**Creative North Star: "The Studio Board"**

A TV quiz-show set at night. The page is a near-black floor ruled like graph paper, with a little film grain and a faint light from above. Neutral dark tiles sit on it, each drawn with a cream hairline and a soft drop into the dark. Five bright accents carry all the colour, and they run as a thin stripe across the top of every page (and only there; 2026-11-16). Lessons are a course you follow, one lit row at a time. Every finished game comes back as a marked test paper, and your recent games, lessons and quizzes make report cards. The mood is warm, playful and on your side. It is a show you are coached through, not an arena you are ranked in.

Density is generous. Type is large (18px body) on one seven-step scale, tap targets are 48px in almost every place, and tiles keep plenty of air. Each colour has one role, so a beginner learns them once: pink means "press this", yellow is the highlight (and, in lessons, the next step), green means right and done, orange means "try again", sky marks a game word or a real-game note. Motion is quick, subtle and the same everywhere: each screen has one short entrance, and things that open, close or change fade and move a few pixels instead of popping. Reduced motion makes all of it instant.

Confirmed visual rejections: anything that makes the site's own screens resemble TFT or the Riot client. That means no navy and gold, no hexagon frames, no metallic borders, no splash art as decoration, and no per-cost rarity colours on the site's screens, menus and buttons. The direction also refuses the neon gaming site, the all-purple stage (dropped 2026-11-11 as stale) and the pale paper sheets (dropped 2026-11-12 as clashing with the dark pages). One exception (owner, 2026-11-12): the game pictures inside lessons and the cheat sheet show the game as it looks, built from set data and labelled as pictures.

**Key Characteristics:**
- Near-black graph-paper ground (44px cream hairlines), film grain, a faint light from above, a four-accent stripe along the top.
- Flat dark tiles with a cream hairline ring and a soft drop. No borders on resting tiles.
- One role per colour (pink action, yellow highlight, green success, orange try again, sky info). Every coloured signal also has a word, letter or icon. One exception, board strength tiers only (owner 2026-11-18: board tiers green/yellow/orange; orange here is a tier colour, not "try again"): Strong green, Playable yellow, Niche orange, on the tier badge and the section heading's meter, always beside the word. Likewise (owner 2026-11-18: play/skip green/red) the board panel's "Play it when" heading and tick are green and "Skip it when" and its cross red (`game-lost` #ff5a5a); their lines stay cream.
- Bungee only for the wordmark, the hero headline, big numbers, grade letters and celebration moments (a results score counting up, the lessons-done count). Bricolage Grotesque for everything else, on a seven-step scale.
- Two layers (2026-11-18): the semantic layer (text, buttons, links, feedback, badges) keeps one role per colour; the atmosphere layer (washes, glows, edges, progress fills, art, icons, motion) brings the accents and level colours back behind the content.
- Glossy tiles: a cream top highlight, a hairline edge lighter at the top, and soft wide elevations; hover lifts a tile one level.
- On the school sheets only: Itim for the teacher's handwriting and Permanent Marker for circled grade letters, in the marker's red-pink.
- Pressable things have a short key edge that sinks when pressed.
- One shared motion vocabulary: three durations (120, 200, 320ms), one ease, one fold, one popover and one dialog pattern, plus short celebrations. Nothing loops except the landing page's hero video and the loading shimmer.

## Colors

A night-studio palette: neutral near-black tiles, cream text, and five bright signal colours that each own one job.

### Primary
- **Buzzer Pink** (#ff4d73), action: the one primary button on a screen outside the lessons ("Carry on" on a paused quiz, "Start learning"), inline links, and the current selection. Text on it is **Studio Ink** (#17101a).
- **Pressed Pink** (#e8386a): hover state of the primary button, and the key edge under it.
- **Pink Shadow** (#3b1423): the tint behind the teacher's "Try this next" tag and a D grade tag.

### Secondary
- **Scoreboard Yellow** (#ffca2c), highlight: the focus ring, the current nav underline, big numbers, the one highlighted card in a set (a 2px ring), the "You" and "Up next" badges, text selection and the caret; and inside lessons only, the `advance` button for the next step (Next card, Check, a track's Start or Continue on /lessons, a final quiz's Start). Text on it is **Studio Ink**. In lessons a solid yellow fill means only the next step: picked tiles and open cards use yellow as a ring or a thin bar.
- **Pressed Yellow** (#f0b514) and **Yellow Key Edge** (#a87a06): the yellow button under the pointer, and its key edge. Decoration only, never text.
- **Yellow Shade** (#35290c): the tint behind yellow tags and the S grade's quiet tag.

### Tertiary
- **Live Green** (#27d17f), success: right answers, "Done", ticks, top 4, passed final quizzes, finished lessons on a rail. It sits on **Deep Green** (#0e2f20) for badges and answer panels.
- **Note Sky** (#37b6e6), info: a lesson's new words (glossary words) and "In a real game" notes only. It sits on **Deep Sky** (#0d2a38).
- **Retry Orange** (#ff9548), try again: "Not quite", tried answers, "Watch out for this", unbuilt components, input errors, and in lesson pictures a loss or a cost (health lost, gold spent). Never "Hard" or "Advanced". It sits on **Ember Brown** (#3a200f). It is warm, never an alarm red.
- **Teacher's Marker** (#ff6b84): the teacher's red-pink marker on the school sheets only: circled grade letters, "try this next!", the teacher's "next time" note and the squiggle under a sheet title.
- **Level colours** (`level-1` #ffca2c, `level-2` #37b6e6, `level-3` #ff9548, each with a tint): Fundamentals, Intermediate and Advanced, the yellow, sky and orange hues under their own token names (2026-11-16) so a level never borrows the highlight, info or try-again job. In the semantic layer only as a small dot or chip, a thin bar, and the level name at body or small size; never a large heading, a fill or a button. In the atmosphere layer (reopened by the owner's 2026-11-18 polish brief) also as section washes, glows, a 3px top edge, the level's number-badge fill and progress fills (`wash-level-*`, `glow-level-*`).
- **Grade colours** (`grade-s` to `grade-d`): their own scale, see the One Grade Language Rule.

### Neutral
- **Studio Black** (#121113): the page ground, ruled like graph paper, the browser theme colour, and the backing behind name plates and badges on pictures.
- **Lit Tile** (#1c1b1e): every card (`ui/Card`), tiles, inputs, school sheets, the marquee sign, the secondary button's hover.
- **Spotlit Tile** (#29272b): a tile that is hovered or picked, the Continue panel, the lit lesson row, the neutral badge, chips on the Boards page.
- **Recessed Black** (#0b0a0c): wells inside a card (`Well`), number pills, grade-bar tracks, empty slots, skeletons, disabled buttons. Never a top-level panel (the final quizzes band became a card in phase 4; two other sunken panels move in phase 5).
- **Hairline** (#2f2d32): dividers between rows and sections, the rule between lane sections.
- **Edge Grey** (#5b575f): secondary-button and input borders, dashed "empty" tiles, the disabled button's edge, the scrollbar thumb.
- **Cream** (#f7ead8): body text and headings.
- **Warm Grey** (#b4aaa4): supporting text, meta lines, inactive nav links, placeholders.

Game-picture tokens (`cost-*`, `game-*`, the `arena` ground) exist only inside `components/game/*` and the lesson pictures. Retired pale-paper tokens (`card`, `card-ink`, `pen`, `envelope` and kin) are kept in `app/globals.css` but unused.

### Named Rules
**The One Role Rule (2026-11-16, replaces the Fixed Roles Rule).** Pink is the action. Yellow is the highlight, and inside lessons the next step. Green is success. Orange is try again. Sky is info (game words, real-game notes). The marker is the teacher. A colour never borrows another colour's job. The three lesson levels have their own `level-*` tokens in the yellow, sky and orange hues, shown in the semantic layer only as a dot or chip with the level name (the atmosphere layer may use them more widely, see the Two Layers Rule) (green and pink stay out, because they mean "done" and "the action"). Difficulty is muted dots plus the word, never coloured. Home step numbers are all yellow. One highlight per set of cards.

**The Two Layers Rule (owner's polish brief, 2026-11-18).** The semantic layer is strict: text colours, buttons, links, feedback states and badges follow the One Role Rule, with four button styles and the seven-step scale. The atmosphere layer (backgrounds, washes, glows, borders and edges, progress fills, illustrations, game art, icons, motion) may use the accents and level colours, as long as text on it passes AA (measured in `tests/contrast.test.ts`), it never imitates a semantic state, it stays behind the content (washes at 8 to 20%: `wash-*` 12%, `wash-strong-*` 14%, `glow-*` 20% at most, glows never on a raised tile) without competing with the page's one primary action, and every animation respects reduced motion. Pink and marker text never sit straight on a wash or glow. Grade washes (`wash-grade-*`) come from the grade scale, never the level colours. Tokens and where each goes: `docs/design-system.md`, "Two layers".

**The Word Beside the Colour Rule.** No signal is carried by colour alone. Grades show a letter and a word ("A, Strong"). Answers show an icon and a word ("Correct", "Tried"). A top-4 finish shows a "Top 4" chip. A final quiz says "Passed" or "Not yet". Every new colour token gets a WCAG AA pair in `tests/contrast.test.ts`.

**The One Grade Language Rule.** Every grade, coaching and quiz alike, uses `components/paper/grades.ts` and its own scale (`grade-s` to `grade-d` in `globals.css`, 2026-11-15): S metallic gold with its star, A green, B silver, C amber-brown, D the marker's pink-red, never a lesson level's yellow, sky or orange (`LETTER_INK`, the same as bar fills in `LETTER_FILL`, on the tints in `LETTER_TINT`), with its word (Excellent, Strong, Solid, Getting there, Room to grow). Low grades stay calm: the marker is the teacher's pen, not an alarm, and the word sits beside it. A final quiz never gets a letter.

**The No Rarity Ramp Rule.** Cost colours belong to unit portraits and game pictures only: a portrait carries the game's cost-colour ring wherever it appears (lesson and quiz pictures, the cheat sheet, board item cards, the lobby), so beginners recognise cost. The site's own chrome (buttons, panels, chips, headings, sections) never takes a cost colour.

## Typography

**Display Font:** Bungee (with size-matched Roboto and DejaVu stand-ins, then Bricolage Grotesque)
**Body Font:** Bricolage Grotesque (variable optical size only; the width axis was dropped 2026-11-13 to halve the download)
**School-sheet faces:** Itim (the teacher's hand) and Permanent Marker (the red pen), not preloaded

**Character:** Bungee is the marquee voice: blocky sign capitals that read as a lit show board. Bricolage Grotesque is warm and a little quirky. At heading size it runs heavy (800, optical size 72). At body size it relaxes to optical size 14. Itim is chosen for legibility first (the owner found Caveat hard to read).

### Hierarchy
One scale of seven steps (2026-11-16), tokens in `app/globals.css`, each a Tailwind utility that carries its line height. Only these sizes render, plus 16px in form controls.
- **Display** (`text-display`, Bungee 400, `clamp(2.5rem, 6vw, 4rem)`, line height 1): the hero headline only.
- **H1** (`text-h1`, Bricolage 800, 36px, 48px from 640px, line height 1.1, letter spacing -0.02em): every page title through `ui/PageHeader`, never Bungee, on every page.
- **H2** (`text-h2`, Bricolage 800, 24px, 30px from 640px, line height 1.2): section headings (`SectionHeading`), school-sheet titles, the closing headline, level names.
- **H3** (`text-h3`, Bricolage 700, 20px, line height 1.3): card titles, question text, the `lg` button label.
- **Body** (`text-body`, Bricolage 400, 18px, line height 1.6): reading text, held to `max-w-prose` (65ch), and the `md` button label (at 800).
- **Small** (`text-small`, Bricolage 400 or 700, 14px, line height 1.5): captions, meta lines, supporting text, nav on phones. The smallest size for information.
- **Micro** (`text-micro`, Bricolage 700, 12px): badges only.
- **Number** (Bungee 400, at a scale size): big numbers only: stat values, lesson numbers, counts, placements, `SheetFigure` counts, grade letters, and the celebration counts (a quiz's results score counting up, the lessons-done count on a lesson's done screen).
- **Hand** (Itim 400, 20px or larger): only what the teacher writes on a sheet: the teacher's note and "try this next!".
- **Marker** (Permanent Marker, 1.875rem in a 48px mark, up to 3.75rem in the large one): circled grade letters on sheets, quiz results and the grade tags on game cards.

Off-scale sizes still on some pages (13px, 11px, 16px outside form controls, 60px, weight 600) go as each page is reworked in phases 2 to 5; the home page is on the scale since 2026-11-16.

### Named Rules
**The Marquee Voice Rule.** Bungee carries five things only: the wordmark, the hero headline, big numbers (lesson and step numbers, placements, stat values, counts), grade letters (2026-11-16) and celebration moments, which are the results score and the lesson-complete count (reopened by the owner's 2026-11-18 polish brief). Page titles, section titles, level names, buttons, the footer name and the closing headline are Bricolage 800. Never paragraphs, never body copy. Bungee ships in one weight (400), so never set it bold or semibold.

**The Sentence Case Rule.** Bricolage text stays in sentence case. Bungee already gives the system its capitals. One exception: the school sheets' small printed labels (`SHEET_LABEL` in `components/paper/links.ts`: kickers like "Lessons and quizzes · private to you" and `SheetFigure` labels) are tracked capitals, like a printed form. Nowhere else.

**The Readable Hand Rule.** Handwriting appears only on the school sheets, at 20px or larger, and only for what a teacher writes. Titles, subject names, labels and numbers stay in Bricolage.

**The Tabular Rule.** Scores, levels, stages, counts and stat values use tabular figures (the `tabular` utility), so numbers line up.

## Layout

The stage is a centred container: 72rem wide (`ui/Container` default) for the landing page, hubs and dashboards, 48rem for narrow reading screens. Side gutters are 20px on phones and 32px from 640px up. Spacing uses one scale: 4, 8, 12, 16, 24, 32, 48, 64 and 96px (Tailwind 1, 2, 3, 4, 6, 8, 12, 16, 24); no one-off arbitrary values where a step fits. Tile grids use 12px gaps, rising to 16px on larger screens. Every card pads 16px on phones and 24px from 640px up, with 8 or 16px gaps inside. Pages pad 32px on top and 56px below (48px and 80px from 640px), sections on a page sit 64px apart, and home sections 96px from 640px.

Every page uses one header (`site/AppHeader`): the wordmark, the five sections (Lessons, Quizzes, Cheat sheet, Boards, My progress; called Profile until 2026-11-16) inline from `lg` with a Menu panel below it, and the account corner, which streams in inside a fixed box so nothing shifts.

The two hubs share one layout (`components/hub`). `/lessons` is a Continue panel across the width (the next lesson, the page's one yellow button, lessons done with a percentage over one bar) and then three track lanes in course order: side by side from `lg`, stacked below it with only the current track open. Each lesson is one 48px row on its track's rail, so the whole course is in view. `/quizzes` folds each track to one header row with its own start button, then the final quizzes card, then the gradebook sheet, folded by default. The page header shows over the hub only: a quiz in progress or its results take the top of the page (2026-11-16).

Lessons are designed phone first. On wide screens the one-card reader sits on the left and the lesson picture on the right (sticky when it fits); a picture too wide for the column (the whole game screen) goes full width under the card. On phones the card comes first and the main button stays in the window. Match detail is designed desktop first: a scoreboard strip, then the test paper in a 27rem column beside the lobby from `xl`.

**The One Primary Rule.** Each screen has one primary action. Outside the lessons it is pink; through a lesson, and for a hub's start or continue, it is the yellow `advance` button. Repeats and alternatives use the secondary or quiet button.

**The 48px Rule.** Buttons, nav items, lesson rows and inputs are at least 48px tall (inputs 56px). A few compact secondary controls are 44px by design (a lane's "About this level" and chevron, card marks, the sticky bar's Top link, item icon hit areas). Player screens keep the "Skip to content" link and `<main id="main">`.

## Elevation & Depth

The system is a hybrid: flat tiles on a dark ground, each drawn with a cream hairline ring and a soft drop shadow that sinks into the dark. Tonal steps carry most of the hierarchy. Recessed Black sits below the tile level, Lit Tile is the resting tile, and Spotlit Tile marks hover, picks and the one lit item in a list. The body background is graph paper: 44px cream hairlines at 4.5%, film grain, and a faint radial light from above fixed to the viewport. School sheets add a finer 22px ruling (`ruled`), half the page's grid, so they read as exercise paper.

### Shadow Vocabulary
- **Card** (`box-shadow: inset 0 0 0 1px rgb(247 234 216 / 0.13), 0 20px 40px -28px rgb(0 0 0 / 0.9)`): every resting card, tile and school sheet.
- **Lift** (`box-shadow: inset 0 0 0 1px rgb(247 234 216 / 0.2), 0 30px 60px -30px rgb(0 0 0 / 0.95)`): the Continue panel, the lit lesson row, a picked answer, a hovered tile, menus and popovers. (`ui/Card` has no lift option since 2026-11-16: a card is the card shadow plus, at most, the highlight ring.)
- **Press** (`box-shadow: 0 4px 0 0 #e8386a, 0 14px 28px -14px rgb(255 77 115 / 0.5)`): the pink primary button.
- **Press accent** (`box-shadow: 0 4px 0 0 #a87a06, 0 14px 28px -14px rgb(255 202 44 / 0.45)`): the yellow `advance` button.
- **Quiet press** (`box-shadow: 0 3px 0 0 #050406, 0 12px 24px -14px rgb(0 0 0 / 0.8)`): a lesson picture's `StageButton`. The secondary button has no key edge since 2026-11-16 (it is an outline).
- **Glow** (`box-shadow: 0 8px 20px -12px rgb(255 202 44 / 0.55)`): the wordmark's TFT tile and S grades only.

### The Gloss Finish (2026-11-18)
One recipe for every card and panel, defined once in `app/globals.css`:
- **Surface highlight** (`shadow-highlight`): `inset 0 1px 0 0` cream at 6%.
- **Edge**: a hairline lighter at the top, cream 16% fading to 4% (`--edge-top`, `--edge-bottom`).
- **Elevation**: `shadow-elevation-rest`, `-hover` and `-overlay`. Each is soft and wide, about 0.3 to 0.8 black. Overlay is for menus, popovers, dialogs and the board panel.
- **`gloss`** puts all three on a card in place of the card shadow, and still composes with the 2px highlight ring.
- **`gloss-lift`** moves a linked tile up one level on hover or keyboard focus. The tile rises 2px (`translate`) while a hover-shadow layer fades in. No box-shadow is transitioned.
- **Primary button**: keeps its press shadow and adds `shine`, one soft sweep each time the pointer arrives.
- **Focus**: the 3px yellow ring now carries a faint matching glow.
- **Loading**: placeholders use `skeleton` blocks and a soft `skeleton-shimmer`.
- **Atmosphere halos** (`shadow-halo-*`): a picked thing's soft light, always beside its state.

### Named Rules
**The Hairline Edge Rule.** Tiles get depth from the cream hairline ring (or the gloss edge, 2026-11-18) and the soft drop, never from a border. Borders and rings appear only on inputs, the secondary and disabled buttons, dashed empty tiles, and state (a picked or right answer, the lit lesson row's yellow ring, the viewer's own lobby row, and the one highlighted card's 2px yellow ring).

**The Key Edge Rule.** The short vertical key edge belongs only to things you press. When pressed, the element moves down by the edge height and the shadow drops away, like a game-show buzzer. Never put a key edge on a static card, a badge or a decoration.

**The Earned Glow Rule.** The yellow glow (`shadow-glow`) marks an earned moment: an S grade, plus the wordmark. Do not spread it to other elements. The atmosphere halos and glows (2026-11-18) are a separate, softer light and never stand in for it.

## Shapes

Shapes are soft, rounded rectangles throughout. Controls (buttons, inputs, notices, small grade tiles, the lit lesson row) use a 14px radius. Tiles, cards, panels, school sheets, answer tiles, the marquee sign and the large grade tile use 20px. Chips, pills and badges are full pills. Very small elements (the wordmark's TFT tile, item icons) use 6px. Lesson nodes, final quiz badges and the account initial are circles. Empty or not-yet states are drawn with a 2px dashed Edge Grey border on a transparent ground; an ungraded subject is a dashed circle with a marker "?" waiting for its grade.

The track lanes add three CSS ground textures behind their headers: a dot grid (Fundamentals), diagonal links (Intermediate) and contour rings (Advanced).

**The Soft Rectangle Rule.** Every container on the site's own screens is a rounded rectangle. No hexagons, no angled or clipped corners, no metallic bevels. Hex spaces appear only inside game pictures.

## Components

Tactile and friendly: things look like lit studio tiles and press like buzzers. The full component list, with every page, lives in `docs/design-system.md`; this section records the parts that define the look.

### Buttons
Four styles only (2026-11-16): primary, secondary, quiet, and advance inside lessons. No coloured edge stripes, per-track fills or marquee labels.
- **Shape:** 14px radius, Bricolage 800 label, icon gap 10px. Sizes: `md` 48px with an 18px label, `lg` 56px with a 20px label, exactly that tall in every style, outline included (2026-11-16). (`xl`, the old Bungee hero button, was removed 2026-11-16.) `fullWidth` is used for the main action on phones. `buttonClass(variant, size)` gives the same look to an element that cannot be a `Button`.
- **Primary:** Buzzer Pink with Studio Ink text and the press shadow. Hover moves to Pressed Pink; press moves the button down 4px and drops the shadow.
- **Secondary:** a 1px Edge Grey outline on transparent with a cream label. Hover lights it to Lit Tile with a Warm Grey edge; press nudges it down 1px.
- **Quiet:** a text button in Warm Grey; hover turns it cream and underlines it. For small extras, Back and Previous.
- **Advance:** Scoreboard Yellow with Studio Ink text and the press-accent shadow, for the next step through a lesson only: Next card, Check, Next question, Next lesson, a track's Start or Continue, a final quiz's Start. Hover moves to Pressed Yellow.
- **Disabled:** flat and neutral (Warm Grey on Recessed Black with an Edge Grey border, no shadow), never faded opacity, so the label stays readable. A disabled link renders as inert text with `aria-disabled`.
- **Lesson extras:** inside a lesson picture, `StageButton` is a raised tile with a short key edge (`primary`) or a flat outline (`quiet`), never yellow.

### Badges
- **Style** (`ui/Badge`, 2026-11-16): a 24px pill with a 12px bold label and 8px side padding, the same height everywhere. Two kinds: neutral (Warm Grey on Spotlit Tile: "Locked", "Lowest grade", a rank) and status, a role colour on its tint: green ("Passed", "Top 4", "Answer", "Strongest"), orange ("Your pick", "Tried"), yellow (the one highlight: "You", "Up next") and sky (info). A lesson level shows as a small dot in its colour on a neutral badge. On a tile already in the same tint (an answered tile) the pill sits on Studio Black instead (`onTint`).
- Filter pills (Boards, cheat sheet search) are controls, not badges. The hubs' "Up next" and "First lesson" are `accent` badges and a quiz's level tag a neutral badge with the level's dot (2026-11-16, phase 4); there is no "You are here" pill.

### Cards / Containers
- **One card** (`ui/Card`): Lit Tile, 20px radius, the card shadow (cream hairline and soft drop), no border, 16px padding on phones and 24px from 640px up. Spotlit Tile on hover where the card is a link.
- **One highlight:** the current or next item in a set gets a 2px Scoreboard Yellow ring (`highlight`), once per group.
- **Wells:** Recessed Black only for a well inside a card (`Well`: fact tiles, a hint). Deep Green and Ember Brown for feedback panels.
- **Shadow Strategy:** the card shadow at rest, lift for the lit or picked item (see Elevation & Depth).

### Inputs / Fields
- **Style:** 56px tall, Lit Tile ground, 2px Edge Grey border, 14px radius, 1.125rem text. The bold label sits above, with an optional Warm Grey hint.
- **Focus:** the global 3px Scoreboard Yellow outline, offset 3px. Hover brightens the border to Warm Grey.
- **Error:** the border turns Retry Orange, and a bold orange message appears below with a screen-reader "Problem:" prefix. The field is linked through `aria-describedby`.

### Navigation
- **Wordmark:** "LEARNING" in Bungee cream, then "TFT" in Bungee on a small yellow tile with the glow.
- **Links:** bold Bricolage at the body step (18px) in Warm Grey, 48px tall. Hover and keyboard focus turn them cream with a 3px Line Strong underline, offset 8px, a preview of the current section's mark (2026-11-16, replacing the faint Lit Tile ground). Guests' "Sign in" looks the same (muted, never pink: pink is the page's one action), its text ending at the header's right edge where the Account button's edge sits, so the corner does not move between the two states. The current section is cream with a 3px yellow underline, offset 8px, plus `aria-current`, so the state never relies on colour alone.
- **Menu and account:** below `lg` a Menu button opens a lit drop panel; signed in, an "Account" button (a yellow Bungee initial in a circle) opens a small panel with My progress, Settings and Sign out. Both use `motion-pop` through `site/useDropPanel`: Escape, a tap outside, tabbing out or a page change closes them.
- **Loading bar:** while the next page loads, a 3px Scoreboard Yellow bar runs under the header (at the window's top once the header has scrolled away), never on the top stripe (2026-11-16).
- **Page tops:** every page opens with `ui/PageHeader` (Bricolage 800 `text-h1`), Lessons, Quizzes and My progress included (2026-11-16). A quiz's or final quiz's results title uses it at `size="h2"` so the score stays the biggest thing, with focus moved to the heading. My progress has one "private to you" line in its intro; an invited tester's tactician strip sits under it.
- **Footer:** the name in Bricolage 800, one row of links (above Riot's notice until 1024px, beside it from there), the notice in `text-small`. The 404 page offers the lessons (primary), the cheat sheet (secondary) and home (quiet).
- **Lessons:** each lesson carries its own quiet breadcrumb row (`lesson/LessonNav`, 2026-11-16): "All lessons / • Fundamentals · Lesson 3 of 9" (the per-lesson bar strip merged into it), and previous and next arrows. The stepper under the title (`lesson/LessonSteps`) is the navigation that leads; "Read more" has no tab, it opens from a quiet link under each step.
- **Cheat sheet:** one sticky bar for the long page (`guide/SectionNav`): a search field first (it widens while in use and pushes the section links aside, never covering one, 2026-11-16; filter chips and results drop from the bar while it is focused or has text), then the section links, quieter than the content, with a short yellow bar under the section in view, then Top. Every link fits from 1280px; narrower screens scroll the links sideways, and phones open the field across the bar from a Search button. The game picture's part buttons sit inside the picture's own outline, so they never read as page navigation.

### School Sheets and Grade Marks (signature)
The report cards, test results, quiz results and the gradebook are the site's own dark tiles (`paper/Sheet`: Lit Tile, 20px radius, card shadow, the 22px `ruled` grid, rising in once), never pale paper. Cream ink and the site's type print everything; the teacher's hand and the marker colour are the flourish.
- **Shared parts** (`components/paper`, 2026-11-14): `grades.ts` holds the one grade language; `SubjectRow` is the one subject row (circled grade, bold name, word and count, a bar, a quiet 44px link), laid out by its list's width; `GradeBar` is the one thin bar, sunken with a hairline ring, filled in the letter's colour after the letter lands; `SubjectMark` gives "Strongest" (a small green tag with a gold star), "try this next!" (in the red hand) and a quiet printed "Lowest grade"; `SheetFigure` is one big real count in Bungee with "of N" beside it (never a made-up overall figure); `SubjectSheet` is the one layout for the coaching report card and test results.
- **MarkerGrade:** the grade letter in Permanent Marker in its letter colour, with a hand-drawn circle that draws itself after the letter pops in; S gets a gold star sticker. An ungraded subject is a dashed "?" circle.
- **Report cards on My progress:** the learning report card comes first for everyone, guests too ("Report card": lessons done, final quizzes passed and quiz subjects graded as `SheetFigure`s, the teacher's note with one pink next step (2026-11-16), a row per level, quiz highlights). The coaching report card follows for invited testers with enough graded games.

### Lesson Rows and the Hubs (signature)
The lessons page is a hub: a Continue panel (Spotlit Tile, lift shadow, the next lesson's icon large on a neutral tile over its track's texture, title, subtitle and the page's one yellow button) with lessons done, the percentage, one bar and the current level and lesson inside it, then three lanes in course order. A lane header (`hub/LaneTitle`, 2026-11-16) is a neutral Bungee number tile with the route to the next lane starting after it (every rule the same length), the level as a small dot and its name in its colour at body size, and the track title at H3, over its faint ground texture, with the level's meter (a thin bar in its colour and "N of M lessons done") and a 44px "About this level". Lessons are whole-row links on the lane's rail, at least 48px with a little air between them: a small round node with the lesson number in Bungee (a green check on the track tint once done), the lesson's subject icon (`lesson/LessonIcon`, 18px, muted, cream on the lit row and on hover), and the bold title (muted once done). Only the lit row (the current lesson: Spotlit Tile, the one highlight, a 2px yellow ring) shows its "Up next" badge and subtitle. The rail lights in the track colour between done lessons. A lane can end with a final quiz tile (a flag node like a rail row).

The quizzes page is its sibling, sharing the same looks: each track is a lit card folded to one header row (the neutral number tile, the level's dot and name with an "Up next" badge on the recommended level, the level's subjects-graded meter, a secondary start button with the level's small dot in a fixed column, a 44px chevron; the recommended level is the one card with the 2px yellow ring; "Take it again" once its quiz was taken), only the current track starts open, and "Or practice one subject" lists quieter rows. Then the final quizzes card (lit, ruled, an H2 title, one row per level with a round flag badge: grey locked, raised cream open, green with a star passed; a state chip, what unlocks it or the last results, and the action in a fixed column), then the gradebook sheet with its folded preview (share right, subjects graded, a thin bar).

### Answer Tiles
Each answer is a lit tile (`lesson/choice`, 20px radius) with no outline at rest; it lifts 2px on hover. Picked: Spotlit Tile, a yellow ring, lift shadow. Tried: Ember Brown, an orange ring, the retry mark and "Tried", with a short 300ms sideways nudge. Right: Deep Green with a green ring, a tick and "Answer" (or "Best here"), settling in from 96%. The rest dim. The feedback panel ("Not quite" or "Correct", each with an icon) folds in below.

### Motion
Quick, subtle and the same everywhere (2026-11-14). Nothing pops in or out and nothing jumps in height: things fade and move a few pixels, and folds grow and shrink.
- **Durations** (owner's polish brief, 2026-11-18: `--dur-fast`, `--dur-base` and `--dur-slow`, read by `duration-fast`/`-base`/`-slow`). `duration-fast` is 120ms, for hover and press. `duration-base` is 200ms, for reveals and toggles. `duration-slow` is 320ms, for celebrations and panels. No other timings, except the loading shimmer's 1.6s sweep (five times the slow duration) and the navigation loading bar's creep (thirty times the slow duration, since it follows the network), and the game picture's gold float (900ms, long enough to read the number). `components/game/motion.ts` uses the same 120/200/320ms and curve (2026-11-18).
- **Ease:** one curve, `--ease` (`cubic-bezier(0.2, 0.8, 0.2, 1)`). `ease-snap` and `ease-glide` both read it, and so does the site-wide default.
- **What moves:** opacity, `translate`, `scale` and `rotate` only (a transition list names `translate`, not `transform`), plus height in the fold patterns and a drawn stroke. No box-shadow transitions on large elements (fade a shadow layer's opacity instead), no layout shift, and `will-change` only while an animation runs.
- **Celebrations** (2026-11-18): `animate-burst` (shapes in the level's colour for a perfect score or a finished lesson), `animate-count-tick` (a count-up settling), `animate-stamp-in` (the final quiz's "Passed"), `animate-pulse-correct` with `animate-tick` (a right answer), and `animate-shake` (a tried answer). Each one ends on its resting state, so reduced motion shows that state at once.
- **Patterns:** `ui/Collapse` (`motion-collapse`) for every show and hide in the page flow (the height animates through grid rows, the content fades and drops 4px, closed content is `inert`); `motion-details` on native `<details>` (`ui/Disclosure`, the one card or quiet-link fold a reader opens, carries it; 2026-11-16); `motion-pop` for a menu, popover or list from a control (fades and drops 6px in over 200ms, leaves in 120ms); `motion-dialog` for a modal `<dialog>` (rises 16px and fades in with its backdrop).
- **Entrances:** `rise`, `pop` (the only overshoot), `flip-in`, `draw` (the marker circle) and `fill` (a grade bar), all at the slow duration since 2026-11-18 (a longer sequence is composed with delays), each played once per screen or once per change.
- **Celebrations (2026-11-18):** a right answer pulses with a drawn tick, a tried one shakes gently; results count up in Bungee (`ui/Celebrate` `CountUp`) over a level wash (`ScoreWash`), a perfect score and a finished lesson or level get a small burst in the level colour (`Burst`), a passed final quiz stamps "Passed" in. Level progress bars are `ui/ProgressBar`. All of it is static under reduced motion.
- **Reduced motion:** a global rule makes every transition instant (0s) and ends animations at once (0.01ms). The shine, the loading shimmer and the progress sheen switch off. Scripted motion goes through `game/motion` and skips itself.

**The Played Once Rule.** Each screen has one entrance sequence (for example: the Continue panel rises, the progress bars grow, the rails fill). Then the screen holds still. Nothing loops or spins; the landing page's hero video and the loading shimmer (while content loads) are the only loops. A celebration or answer pulse plays once, for the moment it marks (2026-11-18). Interactive lesson pictures and the practice round may animate in response to each press. Never override the reduced-motion rule.

## Do's and Don'ts

### Do:
- **Do** use the semantic tokens only (`bg-surface`, `text-ink-muted`, `rounded-card`, `shadow-press`, `duration-base`, `ease-snap`), and the atmosphere tokens (`wash-*`, `glow-*`, `shadow-halo-*`) for colour behind the content. Default Tailwind colours are switched off. A new colour needs a role token in `app/globals.css` and a contrast pair in `tests/contrast.test.ts`.
- **Do** keep one primary action per screen: pink outside the lessons, the yellow `advance` button for the next step through a lesson. Make repeats and alternatives secondary or quiet.
- **Do** pair every coloured signal with a word, letter or icon: "A, Strong", "Correct", "Tried", "Top 4", "Passed".
- **Do** take grade colours and words from `components/paper/grades.ts`, and build sheets from the shared paper parts (`SubjectRow`, `GradeBar`, `SubjectMark`, `SheetFigure`, `SubjectSheet`).
- **Do** call the score a "coaching grade", and say it is private to the player.
- **Do** give cards and panels the gloss finish (`gloss`, `gloss-lift` on linked tiles), and give the key edge only to things you press.
- **Do** keep Bungee to the wordmark, the hero headline, big numbers, grade letters and the celebration counts, and set everything else in Bricolage Grotesque on the seven-step scale (`text-display` ... `text-micro`).
- **Do** use the shared motion: `ui/Collapse` for folds, `motion-details`, `motion-pop` and `motion-dialog`, the three duration tokens and the one ease.
- **Do** keep reading text within 65ch, keep tap targets at 48px (44px only for compact secondary controls), and keep the 3px yellow focus ring.
- **Do** show game art only to identify a unit, item or tactician: Data Dragon pictures and the saved square portraits (`public/sets/<set>/units`) through `next/image`, tactician pictures from CommunityDragon (the one other allowed image host), with the name written beside them.

### Don't:
- **Don't** make the site's own screens resemble TFT or the Riot client: no navy and gold, no hexagon frames, no metallic borders, no splash art as decoration. The game-picture tokens stay inside the game pictures.
- **Don't** colour anything by cost tier except a unit portrait's ring and the game pictures.
- **Don't** call the coaching grade a rank, rating, MMR or ELO, and don't build leaderboards or public scores.
- **Don't** put losses or mistakes in an alarm colour. Orange means "try again", and the marker red-pink belongs only to the teacher's pen on a sheet.
- **Don't** give a final quiz a letter grade, or invent an overall figure that the data does not hold.
- **Don't** set Bungee in paragraphs, or bold or semibold (it has one weight).
- **Don't** add tracked uppercase labels above headings outside the school sheets' printed labels, or use typed characters as icons. Draw icons as SVG.
- **Don't** pop menus in, jump folds in height, or loop or spin anything (the loading shimmer aside), and don't override the global reduced-motion rule.
- **Don't** put pink or marker text straight on a wash or glow, use a wash to mean a state, or let atmosphere compete with the page's one primary action.
- **Don't** use the yellow glow outside S grades and the wordmark, or the key edge on static elements.
- **Don't** outline resting tiles. Depth comes from the hairline ring and the tonal steps; borders and rings mark state only.
