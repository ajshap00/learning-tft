# Design system: "Studio Board"

A TV quiz-show set at night (redesign 2026-11-11, replacing the calm cream notebook after owner feedback that the site was bland). Concepts are tiles you flip; every game comes back as a board of six subject tiles, and your recent games make a report card; the coaching grade lands like the studio sign lighting up. The direction contract lives in `.impeccable/surfaces/app-marketing-page-tsx.md`.

Tokens live in `app/globals.css` (`@theme`), so each is a Tailwind utility (`bg-paper`, `text-ink`, `rounded-card`, `shadow-press`, `font-display`). Default Tailwind colours are switched off: only these names exist. Token names describe roles, kept from the first design so components did not need renaming. `tests/contrast.test.ts` reads the tokens and checks every text/background pair against WCAG AA.

## Colour tokens
| Token | Hex | Role |
|---|---|---|
| `paper` | #160C2A | Page ground: studio plum. A soft coral spotlight from above sits on `body` |
| `surface` / `raised` / `sunken` | #26174D / #33206A / #1D1239 | A lit tile / a tile in focus or hovered / recessed bands and empty slots |
| `line` / `line-strong` | #3B2A6E / #5A479A | Hairlines between tiles / dashed empty tiles, secondary edges |
| `ink` / `ink-muted` | #FFF5EA / #BCAEE0 | Warm white body text / lilac supporting text |
| `primary` / `primary-strong` / `primary-tint` / `on-primary` | #FF5C6C / #E23E58 / #3E1838 / #1A0B26 | Coral: the one action on a screen, reveals, links |
| `accent` / `accent-tint` / `on-accent` | #FFE04A / #3A3218 / #1A0B26 | Lemon: big numbers, headings in signs, points, S grades, the focus ring |
| `correct` / `correct-tint` | #6EF0A8 / #12362F | Mint: right answers, top 4, live figures, "done" |
| `retry` / `retry-tint` | #FFB15C / #3C2614 | Amber: "try again", common mistakes, unbuilt item parts. Warm, never alarm red |
| `card` / `card-ink` / `card-muted` / `card-rule` | #FFF7E6 / #241A3A / #5E5470 / #E7D9BC | The report card: paper, ink, faint ink, ruled lines |
| `pen` | #C32940 | Red pen: report card grades and links |
| `bulb` / `bulb-off` | #FFF2C4 / #4A3A7A | Marquee bulbs |

Fixed colour roles: lemon = points and headings in signs, mint = correct and live figures, coral = the action and reveals, amber = try again. Never colour alone: always a word, letter or icon too.

Other tokens: `rounded-control` (0.875rem), `rounded-card` (1.25rem); `shadow-press` (short key edge plus soft coral glow under primary buttons), `shadow-press-quiet`, `shadow-card` and `shadow-lift` (lit top edge plus soft drop into the dark), `shadow-glow` (lemon glow, only on the wordmark's TFT tile and S grades); `text-display` (fluid marquee size); motion `animate-rise`, `animate-pop`, `animate-flip-in`, `animate-chase` (bulbs, once); utilities `tabular`, `perspective-stage`, `preserve-3d`, `backface-hidden`.

## Type
- **Bungee** (`font-display`, var `--font-marquee`): marquee capitals for big headings in signs, numbers, lesson numbers and grade letters. Short words only; never paragraphs.
- **Bricolage Grotesque** (`font-sans`, var `--font-body`, variable opsz and width): everything else. Headings use weight 800, opsz 72, width 92. Body 18px, line height 1.6.

## Components
- `ui/Button` — `variant: "primary" | "secondary" | "ghost"`, `size: "md" | "lg"` (48px / 56px), `fullWidth`, `href` renders a Link. One primary per screen.
- `ui/Container` (`wide` 72rem default, `narrow` 48rem), `ui/Card` (a lit tile, no outline), `ui/TextInput`, `ui/StatusNotice` (tones on the tints with icon and bold label).
- `site/SiteHeader` (wordmark: "LEARNING" in Bungee plus a lemon "TFT" tile; Lessons and Your games links), `site/AppHeader` (player screens, current link underlined in lemon), `lesson/LessonHeader` (wordmark plus "All lessons"), `site/SiteFooter` (Riot notice, every page).
- `stage/HeroBackdrop` — the landing page's full-screen background: a gameplay clip at `public/hero/gameplay.mp4` when present (muted, looping, paused for reduced motion), otherwise three rows of official unit art from the current set drifting slowly, under a dark plum veil. The only looping motion in the app.
- `ui/Button` size `xl` — the landing's one big call to action, in Bungee capitals.
- `stage/Marquee` — a lit sign framed by bulbs; every other bulb lit, the lit ones chase once on appear. Used for the landing headline and the grade sign.
- Lesson tiles (landing board and `lesson/LessonIndexBoard`) — Bungee number in lemon, bold title, one-line teaser. The start / "Up next" tile is coral with `shadow-press`; done tiles carry a mint "Done" chip. Tiles flip in once, staggered.
- Lesson player — interactive visual (`lesson/visuals/*`, framed by `Stage` with a live caption) beside the text on desktop; "In a real game" panel on `sunken`, "Watch out for this" on `retry-tint`; answer tiles that flip to mint on the right answer, amber "Tried" on a miss.
- `grade/GradeTile` — the letter on a tile: S lemon (the earned moment), A mint on tint, B raised, C and D sunken (calm). Sizes `sm` 48px, `md` 56px, `lg` 80/112px. Always with the word label (`LETTER_LABELS`: Excellent, Strong, Solid, Getting there, Room to grow).
- Match detail — scoreboard strip (placement in Bungee, lemon for top 4, facts in a `dl`); grade sign (`Marquee` with a large `GradeTile`, "A, Strong", "Coaching grade · 84 of 100", a "Based on N of 5 areas" note when data was missing); summary panel (what went well, one thing to try, the lesson button); `grade/AreaBoard` (six subject tiles as tabs, arrow keys move, the chosen tile's numbers and lesson below, "Try next" on the fix area).
- `matches/FinalBoard` — unit cards: wide Data Dragon picture, stars as icons top left, coin plus cost top right (no per-cost colours: the game's rarity colours would look like the client), name plate on a dark fade, items with icons and names.
- `grade/ReportCard` — the player's report card on the games list: a paper sheet (`card` tokens) on the dark stage, "Report card" in Bungee, student and term, one row per subject with a red-pen circled grade (`pen`), a gold star sticker on S, the score, a teacher's comment and a "Revise" lesson link, then attendance and a teacher's note.
- `matches/MatchList` — rows on one tile: placement tile (mint for top 4), title and tag, level and end stage, grade tile with its word.

## Rules for screens
1. One `primary` button per screen. Repeats and alternatives are `secondary` or `ghost`.
2. Never colour alone: grades show a letter and a word; correct/try-again show an icon and a word.
3. Motion is welcome but authored: one entrance per screen (pop, flip-in, bulb chase), snappy ease-out, never looping. Interactive visuals may animate on each interaction. The global reduced-motion rule shortens everything; do not override it.
4. Phone first for lessons; desktop first for match detail. Tap targets at least 48px. Player screens keep the "Skip to content" link and `<main id="main">`.
5. Use tokens, not raw hex. New colour → a semantic token in `globals.css`, this table, and a pair in `tests/contrast.test.ts`.
6. Nothing that resembles TFT or the Riot client: no navy and gold, no hexagon boards or frames, no metallic borders. Unit and item pictures only from Data Dragon through `next/image`, only to identify things.
7. Plain words. Define each game term where it first appears. The score is a "coaching grade", never rank, rating, MMR or ELO (not even "ranked about" in sentences).
8. Reading text stays within `max-w-prose`.
9. After editing `app/globals.css`, check the dev server picked it up: the OneDrive folder sometimes hides the change from the file watcher (append and remove a blank line to retrigger).
