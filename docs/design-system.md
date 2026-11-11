# Design system

A calm study notebook, not a game client. Tokens live in `app/globals.css` (`@theme`), so each one is a Tailwind utility (`bg-paper`, `text-ink`, `border-line`, `rounded-card`, `shadow-press`, `font-display`). Default Tailwind colours are switched off: only these names exist.

## Colour tokens
| Token | Hex | Use |
|---|---|---|
| `paper` | #FBF7EF | Page background |
| `surface` | #FFFDF8 | Cards, panels, inputs |
| `sunken` | #F3EDE0 | Quiet bands, "coming soon" chips |
| `line` / `line-strong` | #E4DCC8 / #CFC4AE | Hairlines, card borders / secondary button border, dashed outlines |
| `ink` | #1E2A26 | Body text, headings (13.9:1 on paper) |
| `ink-muted` | #5A665F | Supporting text (5.6:1 on paper). Not for answers or instructions |
| `primary` / `primary-strong` | #0F6E5C / #0B5A4B | The main action / its hover and pressed edge |
| `on-primary` | #FFFFFF | Text on primary (6.2:1) |
| `primary-tint` | #DCEFE8 | Soft highlight: definitions, "ready" chips |
| `accent` / `accent-tint` / `on-accent` | #F2B33D / #FCEBC5 / #1E2A26 | Reward moments only: lesson complete, grade reveal, milestones |
| `correct` / `correct-tint` | #1F6B3A / #E1F2E4 | Right answer: strong text+icon on tint (5.6:1) |
| `retry` / `retry-tint` | #A3401E / #FBE6DC | Wrong answer, "try again" (5.3:1). Warm, not alarm red |
| `focus` | #0F6E5C | Focus ring (global `:focus-visible`, 3px) |

Other tokens: `rounded-control` (1rem, buttons/chips), `rounded-card` (1.5rem); `shadow-press` (hard key edge under primary buttons), `shadow-press-quiet`, `shadow-card`, `shadow-lift`; `text-display` (fluid hero size); `animate-rise` (one-time entrance), `animate-draw` (one-time SVG stroke, needs `pathLength={1} strokeDasharray="1"`); `ruled` utility (notebook lines, pair with `leading-8`).

## Fonts
- **Fraunces** (`font-display`, CSS var `--font-display-face`): headings, big numbers, the wordmark. Base styles set `SOFT 100` for rounded, friendly letters. Italic allowed for emphasis.
- **Atkinson Hyperlegible Next** (`font-sans`, the body default, var `--font-body`): everything else. Body is 18px, line-height 1.6.

## Components
- `ui/Button` — `variant: "primary" | "secondary" | "ghost"` (default primary), `size: "md" | "lg"` (48px / 56px min height), `fullWidth`, `disabled`, `className`. Pass `href` to render a Next `Link`; otherwise a `<button type="button">` taking normal button props.
- `ui/Container` — `width: "wide" | "narrow"` (72rem / 42rem; use narrow for lessons and reading), `as`, `className`. Handles side gutters.
- `ui/Card` — raised surface. `as`, `padding: "none" | "md" | "lg"`, `elevation: "card" | "lift"`, `className`.
- `site/SiteHeader` (text wordmark, links home; also exports `Wordmark`), `site/SiteFooter` (Riot notice; must appear on every public page).
- `site/AppHeader` — header for player screens (`app/(app)/(player)`): wordmark plus "Lessons" and "Your games". The current section is marked with `aria-current`, a thick underline and dark text, not colour alone. Lessons keep `lesson/LessonHeader` (single "Leave" link).
- `ui/TextInput` — labelled field, 56px tall, `label`, optional `hint`, optional `error`. Hint and error are linked with `aria-describedby`; an error turns the border `retry` and shows bold text under the field (never colour alone). Accepts `ref` and normal input props.
- `ui/StatusNotice` — short message after an action. `tone: "info" | "success" | "problem"` → `sunken` / `correct-tint` / `retry-tint`, each with an icon and a bold label ("Note.", "Done.", "Something went wrong."). Problems use `role="alert"`, the others `role="status"`.
- List row (`matches/MatchList`) — rows inside one `surface` card divided by `line` hairlines; the whole row is a link to the game. Left: a 56px number tile (`primary-tint` for top 4, `sunken` otherwise; hidden from screen readers because the text repeats it). Middle: bold title plus a word tag ("Top 4"), muted detail line (level and end stage move here on phones). Right: Level/Ended `dl` (from `sm`), then the grade tile with its word label underneath and an sr-only sentence ("Coaching grade A, Strong. Open game details.").
- Grade tile (`grade/GradeTile`) — the coaching grade letter on a tinted square: `S` is `accent-tint` with an `accent` ring (the one earned moment), `A`/`B` `primary-tint`, `C`/`D` `sunken` (never an alarm colour), no grade is a dashed outline with "–". Sizes `sm` 48px, `md` 56px, `lg` 80px (112px from `sm`). Always paired with the letter's word label from `content/grading` (`LETTER_LABELS`: Excellent, Strong, Solid, Getting there, Room to grow). Pass `decorative` when the grade is already said in words next to it; otherwise it announces "Coaching grade A, Strong".
- Grade card (match detail) — `Card` `lift` with `animate-rise` once: large grade tile, uppercase "Coaching grade" label, "A, Strong" in Fraunces, the number second ("84.4 out of 100"). A `sunken` note "Based on 3 of 6 areas…" appears when areas had no data. Then "What went well" (check on `correct-tint`), "One thing to try" (arrow on `primary-tint`) and the screen's one primary button to the lesson.
- Area row (`grade/AreaList`) — rows in one `surface` card: small grade tile, area name (with a "Try this next" `primary-tint` tag on the area the summary picked), "B, Solid · 67 of 100" (whole numbers, rounded down), one plain fact with the number behind it, then a `<details>` "How this is measured" (48px tall summary) holding the description and the lesson link. Order: the area to work on, the other areas, Result, then one grouped "Not enough data" row with a dashed tile.
- Board row (`matches/FinalBoard`) — final team as rows in one `surface` card: a 56px square crop of the unit picture (Data Dragon, empty alt because the name is written), bold name, stars (icons hidden, "2 stars · costs 4" in words), items as small 24px pictures with their names; unbuilt components get an "unbuilt part" chip. Pictures stay small so game art never dominates the page.
- Dates on screen use `matches/LocalTime` so they show in the player's own timezone.

## Rules for new screens
1. One `primary` button per screen. Any repeat or alternative is `secondary` or `ghost`.
2. Correct/incorrect never by colour alone: always icon + text label ("Correct", "Not quite") on the `*-tint` background with the strong token for text and icon.
3. `accent` (marigold) only for earned moments. Never for navigation, warnings, or decoration.
4. Phone first: design at 360px, tap targets at least 48px, main action `fullWidth` on phones.
5. Motion only as a reward, played once (`animate-*`), never looping. One exception: a single one-time entrance on the landing hero is allowed; lesson and app screens animate only for rewards. Global reduced-motion rule shortens all animation; do not override it.
6. Use tokens, not raw hex or arbitrary colours. Need a new colour? Add a semantic token in `globals.css` and to this table.
7. Nothing that resembles TFT or the Riot client: no dark navy/gold, hex frames, metallic borders, game-style UI chrome.
8. Plain words. Define each game term where it first appears. The score is a "coaching grade", never rank, rating, MMR or ELO.
9. Player screens have a "Skip to content" link (in `app/(app)/(player)/layout.tsx`); keep `<main id="main">`. Inline text links that act alone (like "Change") get a 48px tall hit area (`-my-3 inline-block py-3`).
10. Reading text stays within `max-w-prose` (about 65 characters per line).
11. Unit and item pictures come only from Data Dragon through `next/image` (the only allowed host in `next.config.ts`), and only to identify things.
