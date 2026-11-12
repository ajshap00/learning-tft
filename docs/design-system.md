# Design system: "Studio Board"

A TV quiz-show set at night (redesign 2026-11-11, replacing the calm cream notebook after owner feedback that the site was bland). Concepts are tiles you flip; every game comes back as a marked test paper, and your recent games make a report card; the coaching grade lands like the studio sign lighting up. The direction contract lives in `.impeccable/surfaces/app-marketing-page-tsx.md`.

Tokens live in `app/globals.css` (`@theme`), so each is a Tailwind utility (`bg-paper`, `text-ink`, `rounded-card`, `shadow-press`, `font-display`). Default Tailwind colours are switched off: only these names exist. Token names describe roles, kept from the first design so components did not need renaming. `tests/contrast.test.ts` reads the tokens and checks every text/background pair against WCAG AA.

## Colour tokens
| Token | Hex | Role |
|---|---|---|
| `paper` | #121113 | Page ground: near-black, a little warm. `body` rules it like graph paper (44px cream hairlines at 4.5%), adds film grain and a faint light from above |
| `surface` / `raised` / `sunken` | #1C1B1E / #29272B / #0B0A0C | A lit tile / a tile in focus or hovered / recessed bands and empty slots |
| `line` / `line-strong` | #2F2D32 / #5B575F | Hairlines between tiles / dashed empty tiles, secondary edges |
| `ink` / `ink-muted` | #F7EAD8 / #B4AAA4 | Cream body text / warm grey supporting text |
| `primary` / `primary-strong` / `primary-tint` / `on-primary` | #FF4D73 / #E8386A / #3B1423 / #17101A | Pink: the one action on a screen, reveals, links |
| `accent` / `accent-tint` / `on-accent` | #FFCA2C / #35290C / #17101A | Yellow: big numbers, headings in signs, points, S grades, the focus ring |
| `correct` / `correct-tint` | #27D17F / #0E2F20 | Green: right answers, top 4, live figures, "done" |
| `sky` / `sky-tint` | #37B6E6 / #0D2A38 | Sky: "in a real game" notes and step markers |
| `retry` / `retry-tint` | #FF9548 / #3A200F | Orange: "try again", common mistakes, unbuilt item parts. Warm, never alarm red |
| `card` / `card-ink` / `card-muted` / `card-rule` | #FFF7E6 / #211B25 / #5F5762 / #E7D9BC | The report card: paper, ink, faint ink, ruled lines |
| `pen` | #C32940 | Red pen: report card grades and links |
| `envelope` / `envelope-shade` | #DCB46A / #C0964C | The report card's envelope (decoration only, no text) |
| `bulb` / `bulb-off` | #FFF2C4 / #3B383F | Marquee bulbs |

Fixed colour roles: yellow = points and headings in signs, green = correct and top 4, pink = the action and reveals, orange = try again, sky = real-game notes. The ground and tiles are neutral near-black so these five carry the colour (palette changed 2026-11-11: the all-purple stage read as stale). The four accents also run as a thin stripe across the top of every page (`stripe` utility). Never colour alone: always a word, letter or icon too.

Other tokens: `rounded-control` (0.875rem), `rounded-card` (1.25rem); `shadow-press` (short key edge plus soft pink glow under primary buttons), `shadow-press-quiet`, `shadow-card` and `shadow-lift` (a cream hairline around the tile plus soft drop into the dark), `shadow-glow` (yellow glow, only on the wordmark's TFT tile and S grades); `text-display` (fluid marquee size); motion `animate-rise`, `animate-pop`, `animate-flip-in`, `animate-chase` (bulbs, once); utilities `tabular`, `perspective-stage`, `preserve-3d`, `backface-hidden`.

## Type
- **Bungee** (`font-display`, var `--font-marquee`): marquee capitals for big headings in signs, numbers, lesson numbers and grade letters. Short words only; never paragraphs.
- **Bricolage Grotesque** (`font-sans`, var `--font-body`, variable opsz and width): everything else. Headings use weight 800, opsz 72, width 92. Body 18px, line height 1.6.
- **Patrick Hand** (`font-hand`, var `--font-handwriting`): handwriting, on paper only (report card and test papers). Subject names in capitals; comments at 20px or larger.
- **Permanent Marker** (`font-marker`, var `--font-red-pen`): the teacher's red marker, on paper only: grade letters, scores and short margin notes ("try this next!").

## Components
- `ui/Button` — `variant: "primary" | "secondary" | "ghost"`, `size: "md" | "lg"` (48px / 56px), `fullWidth`, `href` renders a Link. One primary per screen.
- `ui/Container` (`wide` 72rem default, `narrow` 48rem), `ui/Card` (a lit tile, no outline), `ui/TextInput`, `ui/StatusNotice` (tones on the tints with icon and bold label).
- `site/SiteHeader` (wordmark: "LEARNING" in Bungee plus a yellow "TFT" tile; Lessons and Your games links), `site/AppHeader` (player screens, current link underlined in yellow), `lesson/LessonHeader` (wordmark plus "All lessons"), `site/SiteFooter` (Riot notice, every page).
- `stage/HeroBackdrop` — the landing page's full-screen background: a gameplay clip at `public/hero/gameplay.mp4` when present (muted, looping, paused for reduced motion), otherwise three rows of official unit art from the current set drifting slowly, under a dark plum veil. The only looping motion in the app.
- `ui/Button` size `xl` — the landing's one big call to action, in Bungee capitals.
- `stage/Marquee` — a lit sign framed by bulbs; every other bulb lit, the lit ones chase once on appear. Used for the landing headline and the grade sign.
- Lesson tiles (landing board and `lesson/LessonIndexBoard`) — Bungee number in yellow, bold title, one-line teaser. The "Up next" tile is raised with a yellow outline; done tiles carry a green "Done" chip. Tiles flip in once, staggered.
- Lesson page — `lesson/LessonNav` (numbered chips, one per lesson, so any lesson is one click away; current is yellow, done lessons carry a check; on phones it is "Lesson 3 of 9" between previous and next arrows), the title with its Bungee number and teaser, then `lesson/LessonSteps`: three word tabs (no numerals, so the lesson chips are the only numbered strip) that each fit one screen. 1 The idea (the lines beside the interactive visual, `lesson/visuals/*` framed by `Stage` with a live caption), 2 In a real game (numbered tip tiles in sky, "Watch out for this" on a tile with an orange outline), 3 Quick check (answer tiles that flip). Next and Back buttons walk the steps; arrow keys move between tabs; a visual keeps its state while another step is open.
- `grade/GradeTile` — the letter on a tile: S yellow (the earned moment), A green on tint, B raised, C and D sunken (calm). Sizes `sm` 48px, `md` 56px, `lg` 80/112px. Always with the word label (`LETTER_LABELS`: Excellent, Strong, Solid, Getting there, Room to grow).
- Match detail — scoreboard strip (placement in Bungee, yellow for top 4, facts in a `dl`), then `grade/TestPaper`: the game's grade on the same `paper/SubjectSheet` as the report card, so the two read as one school's paperwork. "Test results", the overall grade circled big in the corner with its word and score, the six subjects with their grades, the teacher's note (what went well with a gold star in ink, one thing to try in red pen, the lesson link) and a line about the place. "See how it was marked" unfolds what the game showed for each subject, what the subject measures and its lesson; the subject to fix is marked "try this next!".
- `matches/FinalBoard` — unit cards: wide Data Dragon picture, stars as icons top left, coin plus cost top right (no per-cost colours: the game's rarity colours would look like the client), name plate on a dark fade, items with icons and names.
- `paper/Sheet` — a sheet of paper on the stage: `card` background, a 2px ink outline with slightly uneven `paper-edge` corners, a tight `shadow-paper`, slides up once (`animate-slide-out`). It sits straight: tilted text renders soft. `envelope` tucks a manila envelope (`envelope` tokens) behind it.
- `paper/MarkerGrade` — a grade letter in red marker with a hand-drawn circle; the letter pops in, then the circle draws itself (`animate-draw`); each grade in a column leans differently and is staggered; S gets a gold star sticker with an ink outline. Sizes `sm` 48px and `lg` 80/96px. Screen readers hear "A, Strong".
- `paper/SubjectSheet` — the one layout for both paper screens, built as a printed form filled in by hand. Printed parts are crisp body type (small capital labels, facts, analysis, buttons, hairline rules in ink at 20%); handwriting is kept for the title, subject names and the teacher's note (20px or larger), and the marker for grades. Folded: six subjects in two columns (a 3 by 2 grid of badges on phones). The button unfolds one row per subject with its detail, and returns the reader to the top of the sheet. `paper/links` holds the paper link style (red pen for the lesson that matters, quiet ink otherwise).
- On paper the focus ring is ink, not yellow (yellow on cream is too faint).
- `paper/Squiggle` — a wavy pen underline that draws itself under a handwritten heading.
- `grade/ReportCard` — the report card on the games list: a `SubjectSheet` sliding out of its envelope with the six subjects averaged over the last graded games, the teacher's note in red pen with the lesson link, one attendance line and a "Parent's signature" line. "Read the full report" unfolds a write-up per subject: the teacher's comment, two or three sentences built from the real numbers in those games, how the grades were spread, whether it is getting better, one thing to practise and the "Revise" link.
- `matches/MatchList` — a wall of game cards (3 across on desktop, 9 at a time with "Show more"). Each card is pictured with the final team's most valuable unit, has the place as the big Bungee number (yellow plus a "Top 4" chip for top 4), the coaching grade on a tilted paper tag in red marker with its word, mode and date, level and end stage, "Try next: <subject>" and "Open".
- `game/GameScreen` — a picture of the game screen on a computer, drawn with the current set's real units, traits and items (`lib/sets/demo-screen.ts` picks a believable team by range and shared traits, never by name): trait list with icons and counts, stage tracker, hex board, bench, item parts, player list with health, gold, level and reroll buttons, and a shop of five unit cards. A row of buttons (and the picture itself) picks a part; the picked part is outlined in yellow and explained. On phones the picture keeps its size and scrolls sideways. Shown on the cheat sheet and, with one part outlined, in each lesson's "In a real game" step.
- `game/HexBoard` — your half of the board: four interlocking rows of seven hex spaces, units as real portraits with a cost-coloured outline, stars above and items below. Still picture, or every space a button (the positioning lesson moves a real tank and carry with it). Board portraits are the square ones in `public/sets/{set}/units/`, so the face sits in the middle of the hex and stays sharp.
- `game/HoverCard` — wraps a unit or trait in a game picture and shows a card next to it while the pointer is over it; a tap does the same on a phone. The card is drawn at the end of the page against the window, so scrolling boxes cannot cut it off, and it closes on scroll or Escape. It opens on keyboard focus only where `focusable` is set, which the cheat-sheet unit tiles use. The game picture itself is `aria-hidden` and described by the row of part buttons above it, so its cards are for pointer users.
- `game/InfoCards` — what the cards say. `UnitInfo`: name, range, cost, traits, ability name with mana and the ability in words (no numbers, which the game file does not carry; the card says the exact numbers are in the game). `TraitInfo`: name, how many you have, what it does, each breakpoint with what it gives (reached ones brighter) and the units that carry it.
- `guide/RecipePicker` — item recipes: a row of item-part buttons (picture plus name), then the ten items that part makes, each with the other part named.
- Cheat sheet page — the screen map, recipes, trait tiles (name, breakpoints in Bungee yellow, member units) and unit tiles by cost (wide picture, name, traits).

## Rules for screens
1. One `primary` button per screen. Repeats and alternatives are `secondary` or `ghost`.
2. Never colour alone: grades show a letter and a word; correct/try-again show an icon and a word.
3. Motion is welcome but authored: one entrance per screen (pop, flip-in, bulb chase), snappy ease-out, never looping. Interactive visuals may animate on each interaction. The global reduced-motion rule shortens everything; do not override it.
4. Phone first for lessons; desktop first for match detail. Tap targets at least 48px. Player screens keep the "Skip to content" link and `<main id="main">`.
5. Use tokens, not raw hex. New colour → a semantic token in `globals.css`, this table, and a pair in `tests/contrast.test.ts`.
6. Nothing that resembles TFT or the Riot client: no navy and gold, no hexagon boards or frames, no metallic borders. Unit and item pictures only from Data Dragon through `next/image`, only to identify things. Exception (owner, 2026-11-12): game pictures inside lessons and the cheat sheet (`components/game/*`) show the game as it looks, on the `arena` background, with hex spaces and cost-coloured outlines (`cost-1`, `correct`, `sky`, `cost-4`, `accent` for 1 to 5 gold). Nothing outside those pictures may use them.
7. Plain words. Define each game term where it first appears. The score is a "coaching grade", never rank, rating, MMR or ELO (not even "ranked about" in sentences).
8. Reading text stays within `max-w-prose`.
9. After editing `app/globals.css`, check the dev server picked it up: the OneDrive folder sometimes hides the change from the file watcher (append and remove a blank line to retrigger).
