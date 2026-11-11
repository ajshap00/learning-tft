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
- List row (`matches/MatchList`) — rows inside one `surface` card divided by `line` hairlines. Left: a 56px number tile (`primary-tint` for top 4, `sunken` otherwise; hidden from screen readers because the text repeats it). Middle: bold title plus a word tag ("Top 4"), muted detail line. Right: small label/value pairs in a `dl`. Grades join each row in milestone 3.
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
