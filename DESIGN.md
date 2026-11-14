---
name: Learning TFT
description: A game show you are coached through. Lessons are tiles you flip; every game comes back as a board with a private coaching grade.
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
  accent-tint: "#35290c"
  on-accent: "#17101a"
  correct: "#27d17f"
  correct-tint: "#0e2f20"
  retry: "#ff9548"
  retry-tint: "#3a200f"
  bulb: "#fff2c4"
  bulb-off: "#3b383f"
  focus: "#ffca2c"
typography:
  display:
    fontFamily: "Bungee, Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.4rem, 5.2vw + 1rem, 5.5rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "0em"
  headline:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontVariation: "'opsz' 72, 'wdth' 92"
  title:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.33
    letterSpacing: "-0.02em"
    fontVariation: "'opsz' 72, 'wdth' 92"
  number:
    fontFamily: "Bungee, Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
    fontVariation: "'opsz' 14"
  body-small:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.43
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
  card: "20px"
  card-wide: "24px"
  panel-wide: "32px"
  section: "64px"
  section-wide: "96px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.primary-strong}"
  button-primary-lg:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "16px 28px"
    height: "56px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.primary-tint}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card}"
  panel-sunken:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card}"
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
  chip-correct:
    backgroundColor: "{colors.correct-tint}"
    textColor: "{colors.correct}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-retry:
    backgroundColor: "{colors.retry-tint}"
    textColor: "{colors.retry}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-neutral:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  grade-tile-s:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-a:
    backgroundColor: "{colors.correct-tint}"
    textColor: "{colors.correct}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-b:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-c:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-d:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    size: "48px"
  grade-tile-lg:
    rounded: "{rounded.card}"
    size: "80px"
  lesson-tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  lesson-tile-hover:
    backgroundColor: "{colors.raised}"
  lesson-tile-start:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.card}"
    padding: "20px"
  marquee-sign:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "32px"
---

# Design System: Learning TFT

## Overview

**Creative North Star: "The Studio Board"**

A TV quiz-show set at night. The page is a dark plum stage under a soft coral spotlight. Violet tiles sit on it, each lit along its top edge. Concepts are tiles you flip. Every finished game comes back as a board of five category tiles. The coaching grade lands like the studio sign lighting up: a framed sign, a ring of marquee bulbs that chase once, and the letter popping into place. The mood is warm, playful and on your side. It is a show you are coached through, not an arena you are ranked in.

Density is generous. Type is large (18px body), tap targets are at least 48px, and tiles keep plenty of air. Colour roles are fixed, so a beginner learns them once: lemon means points and earned moments, mint means right, coral means "press this", amber means "try again". Motion is snappy, authored and played once. Content always arrives in one short entrance sequence per screen, then holds still. Reduced motion collapses every entrance to an instant.

Confirmed visual rejections: anything that resembles TFT or the Riot client. That means no navy and gold, no hexagon boards or frames, no metallic borders, no splash art as decoration, and no per-cost rarity colours. The direction also refuses the neon gaming site and the cream study notebook that came before it. Game art appears only as Riot Data Dragon pictures, and only to identify a unit or item.

**Key Characteristics:**
- Dark plum stage with a coral spotlight from above and a faint mint wash at the lower right.
- Flat violet tiles with a lit top edge and a soft drop into the dark. Tiles have no outlines.
- Four fixed colour roles (lemon, mint, coral, amber). Every coloured signal also has a word, letter or icon.
- Bungee marquee capitals for short words and numbers. Bricolage Grotesque for everything else.
- On paper only (report card, test papers): Itim handwriting and Permanent Marker red-pen grades.
- Pressable things have a short "buzzer" key edge that sinks when pressed.
- Entrances pop, flip in or chase once, staggered. Nothing loops.

## Colors

A night-studio palette: deep plum and violet tiles, warm white text, and four bright signal colours that each own one job.

### Primary
- **Buzzer Coral** (#ff4d73): the one action on a screen (the primary button, the lit Start tile), reveals, and inline links. Text on it is **Studio Ink** (#17101a).
- **Pressed Coral** (#e8386a): hover state of the primary button, and the key edge under it.
- **Coral Shadow** (#3b1423): ghost-button hover ground, and the circle behind the "One thing to try" arrow.

### Secondary
- **Scoreboard Lemon** (#ffca2c): headings inside signs ("Start here."), tile numbers, top-4 placements, the S grade, the focus ring, text selection, and the caret. Text on it is **Studio Ink** (#17101a). **Lemon Shade** (#35290c) is its tint.

### Tertiary
- **Live Mint** (#27d17f): right answers, "Done", "Top 4", "Ready now", A grades, and live figures such as the profile radar shape. It sits on **Deep Mint** (#0e2f20) for chips and answer panels.
- **Retry Amber** (#ff9548): "Not quite", tried answers, "Watch out for this", unbuilt item parts, and input errors. It sits on **Ember Brown** (#3a200f). It is warm, never an alarm red.

### Neutral
- **Studio Plum** (#121113): the page ground, the browser theme colour, and the backing behind name plates and badges on pictures.
- **Lit Tile Violet** (#1c1b1e): cards, tiles, inputs, the marquee sign, the secondary button.
- **Spotlit Violet** (#29272b): a tile that is hovered or selected, and the B grade.
- **Recessed Plum** (#0b0a0c): supporting panels ("In a real game", the area detail, captions), empty slots, skeletons, and C and D grades.
- **Hairline Violet** (#2f2d32): dividers between list rows and section rules, radar grid lines.
- **Edge Violet** (#5b575f): secondary-button and input borders, dashed "empty" or "coming soon" tiles, empty progress dots, the scrollbar thumb.
- **Warm White** (#f7ead8): body text and headings.
- **Lilac** (#b4aaa4): supporting text, meta lines, inactive nav links, placeholders.
- **Bulb Glow** (#fff2c4) and **Bulb Off** (#3b383f): marquee bulbs only.

### Named Rules
**The Fixed Roles Rule.** Lemon is points and earned moments. Mint is correct and live. Coral is the action and reveals. Amber is try again. A colour never borrows another colour's job.

**The Word Beside the Colour Rule.** No signal is carried by colour alone. Grades show a letter and a word ("A, Strong"). Answers show an icon and a word ("Correct", "Tried"). A top-4 finish shows a "Top 4" chip. Every new colour token gets a WCAG AA pair in `tests/contrast.test.ts`.

**The Calm Bottom Rule.** C and D grades sit on Recessed Plum, never on amber or coral. The palette has no red. Low results are quiet, not alarming.

**The No Rarity Ramp Rule.** Unit cost is a coin icon plus a number on a dark badge. Never colour by cost: the game's grey, green, blue, purple and gold ramp would make the screen look like the game client.

## Typography

**Display Font:** Bungee (with Bricolage Grotesque, ui-sans-serif fallback)
**Body Font:** Bricolage Grotesque (variable optical size and width, with ui-sans-serif, system-ui fallback)

**Character:** Bungee is the marquee voice: blocky sign capitals that read as a lit show board. Bricolage Grotesque is warm and a little quirky. At heading size it runs heavy (800) and slightly narrow (width 92, optical size 72). At body size it relaxes to optical size 14.

### Hierarchy
- **Display** (Bungee 400, fluid clamp from 2.4rem to 5.5rem, line height 0.98): the landing sign headline only. The lesson board title uses Bungee at 3rem to 3.75rem.
- **Headline** (Bricolage 800, 2.25rem on phones to 3rem, line height about 1, letter spacing -0.02em): page titles and landing section titles ("How it works", "Your games").
- **Title** (Bricolage 800, 1.5rem to 1.875rem): app section headings, the area detail heading, the grade sign words ("A, Strong"). Tile titles use 1.125rem to 1.25rem at 800.
- **Number** (Bungee 400, 1.875rem to 2.25rem, line height 1): lesson tile numbers ("01"), step numbers, placements (up to 3.75rem on the scoreboard), stat values, grade letters (1.5rem in a small tile, up to 4.5rem in the large tile).
- **Body** (Bricolage 400, 1.125rem, line height 1.6): reading text, held to `max-w-prose` (65ch). Lesson key points run at 1.25rem.
- **Body small** (Bricolage 400, 1rem): supporting text, subtitles, notices, panel copy, mostly in Lilac.
- **Label** (Bricolage 700, 0.875rem, sentence case): chips, meta lines, stat labels. Badges inside tiles drop to 0.75rem.

### Named Rules
**The Marquee Voice Rule.** Bungee carries short words and numbers only: the sign headline, tile and step numbers, placements, stat values, grade letters, the wordmark, and two-word tile calls ("Start here", "Up next"). Never paragraphs, never body copy. Bungee ships in one weight (400), so never set it bold or semibold.

**The Sentence Case Rule.** Bricolage text stays in sentence case. Bungee already gives the system its capitals. Do not add tracked uppercase labels above headings.

**The Tabular Rule.** Scores, levels, stages and stat values use tabular figures (the `tabular` utility), so numbers line up.

## Layout

The stage is a centred container: 72rem wide for the landing page and dashboards, 48rem for narrow reading screens. Side gutters are 20px on phones and 32px from 640px up. Spacing follows the Tailwind 4px scale. Tile grids use 12px gaps, rising to 16px on larger screens. Cards pad 20px (24px from 640px up). A screen's main panel pads 24px (32px up). Landing sections are separated by a 60% Hairline Violet rule and 64px of vertical space (96px up).

Boards are the recurring layout. The landing lesson board shows nine tiles: two columns on phones, three columns (a 3 by 3 board) from 640px. The lesson index uses one column below 420px, two columns up to 1024px, then three. The area board uses two columns, then three. The final-team lineup steps from two to three to four columns.

Lessons are designed phone first. On desktop the interactive visual sits in the left column (sticky) and the text on the right. On phones the lesson header comes before the visual, and the main lesson button sticks to the bottom of the screen above a hairline. Match detail is designed desktop first: a scoreboard strip, then the grade sign and summary (5 parts) beside the area board (7 parts), then the final team.

**The One Coral Rule.** Each screen has one primary action in coral. Repeats and alternatives use the secondary or ghost button.

**The 48px Rule.** Every link, button, tab and nav item is at least 48px tall. Player screens keep the "Skip to content" link and `<main id="main">`.

## Elevation & Depth

The system is a hybrid: flat tiles with a lit top edge, set on a dark stage, plus a soft drop shadow that sinks into the dark. Tonal steps carry most of the hierarchy. Recessed Plum sits below the tile level, Lit Tile Violet is the resting tile, and Spotlit Violet marks hover and selection. Shadows add the stage lighting. The body background adds a coral spotlight from above (13% coral radial gradient) and a faint mint wash at the lower right (5%), fixed to the viewport.

### Shadow Vocabulary
- **Tile** (`box-shadow: inset 0 1px 0 0 rgb(255 255 255 / 0.08), 0 22px 44px -26px rgb(0 0 0 / 0.75)`): every resting card and tile.
- **Lift** (`box-shadow: inset 0 1px 0 0 rgb(255 255 255 / 0.1), 0 34px 64px -30px rgb(0 0 0 / 0.85)`): hero moments. Used on the marquee sign, the lesson visual stage, the selected area tile and the picked answer.
- **Buzzer** (`box-shadow: 0 4px 0 0 #e8386a, 0 14px 28px -12px rgb(255 92 108 / 0.55)`): the primary button and the coral Start or "Up next" tile.
- **Quiet buzzer** (`box-shadow: 0 3px 0 0 #120a24, 0 12px 24px -14px rgb(0 0 0 / 0.7)`): the secondary button.
- **Earned glow** (`box-shadow: 0 8px 22px -10px rgb(255 224 74 / 0.65)`): the S grade tile and the wordmark's TFT tile only.

### Named Rules
**The Lit Edge Rule.** Tiles get depth from the 1px inner highlight and the soft drop, never from an outline. Borders and rings appear only on inputs, the secondary button, dashed empty tiles, and state (a picked or right answer, the selected area tile).

**The Buzzer Rule.** The short vertical key edge belongs only to things you press. When pressed, the element moves down by the edge height and the shadow drops away, like a game-show buzzer. Never put a buzzer edge on a static card, a badge or a decoration.

**The Earned Glow Rule.** Lemon glow marks an earned moment: an S grade, plus the wordmark. Do not spread it to other elements.

## Shapes

Shapes are soft, rounded rectangles throughout. Controls (buttons, inputs, notices, small grade tiles, stat boxes) use a gentle 14px radius. Tiles, cards, panels, the marquee sign and the large grade tile use 20px. Chips and badges are full pills. Very small elements (the wordmark's TFT tile, item icons) use 6px. Progress dots and bullet markers are small rounded bars and squares. Empty or not-yet states are drawn with a 2px dashed Edge Violet border on a transparent ground.

The marquee frame is the signature silhouette: a 5px dotted ring of bulbs inset 9px inside the sign, with every other bulb lit.

**The Soft Rectangle Rule.** Every container is a rounded rectangle. No hexagons, no angled or clipped corners, no metallic bevels. The profile radar is a five-point chart because there are five grade areas. Never redraw it with six points.

## Components

Tactile and friendly: things look like lit studio tiles and press like buzzers.

### Buttons
- **Shape:** gently rounded (14px), bold Bricolage label, icon gap 10px.
- **Primary:** Buzzer Coral with Studio Ink text and the buzzer shadow. Medium is 48px tall with 12px by 20px padding. Large is 56px tall with 16px by 28px padding. `fullWidth` is used for the main action on phones.
- **Hover / Press:** hover moves to Pressed Coral. Press moves the button down 4px and drops the shadow. Transitions run 150ms ease-out.
- **Secondary:** Lit Tile Violet with a 2px Edge Violet border and the quiet buzzer. The border brightens to Lilac on hover, and the button sinks 3px on press.
- **Ghost:** transparent with coral text. Hover adds the Coral Shadow ground and an underline.
- **Disabled:** 50% opacity, no shadow, not-allowed cursor. A disabled link renders as inert text with `aria-disabled`.
- **Stage button:** inside lesson visuals, a 48px control in coral (with buzzer) or quiet Recessed Plum.

### Chips
- **Style:** full pills, label type (0.875rem bold), tint ground with matching text: mint on Deep Mint ("Done", "Top 4", "Ready now"), amber on Ember Brown ("unbuilt part"), Lilac on Recessed Plum ("Coming soon"), warm white on Lit Tile Violet (active traits, with the unit count in Lilac).
- **Action badge:** "Try next" on the area board is a small solid coral pill with Studio Ink text that never wraps.
- **Picture badges:** stars and cost sit in pills on 85% Studio Plum over unit pictures.

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** Lit Tile Violet for resting tiles. Recessed Plum for supporting panels. Deep Mint and Ember Brown for feedback panels.
- **Shadow Strategy:** the tile shadow at rest, lift for hero moments (see Elevation & Depth).
- **Border:** none.
- **Internal Padding:** 20px, rising to 24px. Main panels use 24px, rising to 32px.

### Inputs / Fields
- **Style:** 56px tall, Lit Tile Violet ground, 2px Edge Violet border, 14px radius, 1.125rem text. The bold label sits above, with an optional Lilac hint.
- **Focus:** the global 3px Scoreboard Lemon outline, offset 3px. Hover brightens the border to Lilac.
- **Error:** the border turns Retry Amber, and a bold amber message appears below with a screen-reader "Problem:" prefix. The field is linked through `aria-describedby`.

### Navigation
- **Wordmark:** "LEARNING" in Bungee warm white, then "TFT" in Bungee on a small lemon tile with the earned glow.
- **Links:** bold Bricolage 1rem in Lilac, 48px tall, 14px radius. Hover gives a Lit Tile Violet ground and warm white text. On player screens, the current link is warm white with a 3px lemon underline, offset 8px, so the state never relies on colour alone.
- **Mobile:** "Your games" shortens to "Games" below 640px so the header fits at 360px. Lessons use a quieter header with only the wordmark and "All lessons".

### Marquee Sign (signature)
A Lit Tile Violet tile with the lift shadow, framed by a ring of bulbs. Every other bulb is lit in Bulb Glow with a soft drop-shadow halo. The lit bulbs chase around the frame once (1400ms, linear) when the sign appears, then hold still. The frame is decorative and hidden from screen readers. Used for the landing headline and for the grade sign on match detail.

### Grade Tile (signature)
The coaching grade letter in Bungee on a tile: S on Scoreboard Lemon with the earned glow, A in mint on Deep Mint, B on Spotlit Violet, C on Recessed Plum, D on Recessed Plum with Lilac text. A missing grade shows a dashed empty tile with a dash. Sizes are 48px, 56px, and large (80px, rising to 112px, 20px radius). It always comes with its word (Excellent, Strong, Solid, Getting there, Room to grow) visibly nearby or in its accessible label. The radar and the area list reuse these exact pairings.

### Lesson Tiles and Boards (signature)
The lessons page is a hub (2026-11-14): a Continue panel (the next lesson's icon large on its track's tint and texture, title, subtitle and the page's one yellow button) beside a course meter (one pip per lesson in three runs, lit in the track colour when done), then the three tracks as lanes in course order, side by side on wide screens. Each lane has its own accent (lemon, sky, amber) and a CSS ground texture behind its header (dot grid, diagonal links, contour rings). Lessons are rows on the lane's rail: a 48px icon node, Bungee number, heavy title, Lilac subtitle. Done rows carry a mint check badge and "Done"; the rail between two done lessons lights in the track colour. The next lesson of the current track is the lit row (Spotlit Violet, lift shadow, accent ring, "Start here" / "Up next" pill). Once progress loads the panel rises, the pips light in order and the rails fill down, once. The quizzes page is its sibling (2026-11-14): the same panel, meter, lane header and rail parts (`components/hub`), with Fundamentals and Advanced decisions as two lanes of subjects that each start a quiz in one tap, and the marker gradebook sheet beside the shorter lane.

### Area Board
The five grade areas are tiles built as tabs, and arrow keys move between them. The selected tile is Spotlit Violet with the lift shadow and a 2px lemon ring. Below the tiles, a Recessed Plum panel shows the chosen area's letter and word, its fact, what it measures, and a coral lesson link.

### Answer Tiles
Each answer is a 64px tile with a 2px border and a round marker. Picked: lemon border, Spotlit Violet, lift shadow. Tried: Ember Brown, amber retry icon, and a "Tried" pill. Right: flips in once to Deep Mint with a mint border, a check, and an "Answer" pill. The feedback panel rises in below ("Not quite" or "Correct", each with an icon).

### Final Team Cards
Each unit is a tile with a wide 2:1 Data Dragon picture. Stars sit at the top left and a coin plus cost at the top right, both on dark pills. The name plate sits on a Studio Plum fade at the bottom. Below the picture, the unit's items are listed with 28px icons and written names. Cards rise in, staggered 40ms.

### Motion
One easing for everything that enters: `cubic-bezier(0.16, 1, 0.3, 1)`. Entrances are `rise` (560ms, up from 14px), `pop` (520ms, a slight overshoot to 1.04), `flip-in` (640ms, from -92 degrees on X) and the bulb `chase` (1400ms, once). State changes run at 150ms to 200ms ease-out. A global `prefers-reduced-motion` rule cuts every animation and transition to 0.01ms.

**The Played Once Rule.** Each screen has one entrance sequence (for example: sign pop and bulb chase, then tiles flipping in staggered). Then the screen holds still. Nothing loops, pulses or spins. Interactive lesson visuals may animate in response to each tap. Never override the reduced-motion rule.

## Do's and Don'ts

### Do:
- **Do** use the semantic tokens only (`bg-surface`, `text-ink-muted`, `rounded-card`, `shadow-press`). Default Tailwind colours are switched off. A new colour needs a role token in `app/globals.css` and a contrast pair in `tests/contrast.test.ts`.
- **Do** keep one coral primary action per screen. Make repeats and alternatives secondary or ghost.
- **Do** pair every coloured signal with a word, letter or icon: "A, Strong", "Correct", "Tried", "Top 4".
- **Do** call the score a "coaching grade", show it as a letter on a Grade Tile, and say it is private to the player.
- **Do** keep tiles flat with the lit top edge and soft drop (the tile and lift shadows), and give the buzzer edge only to things you press.
- **Do** set short words and numbers in Bungee, and everything else in Bricolage Grotesque at the recorded weights.
- **Do** play each screen's entrance once with the snap ease, and let reduced motion collapse it.
- **Do** keep reading text within 65ch, keep tap targets at 48px or more, and keep the 3px lemon focus ring.
- **Do** show unit and item pictures only from Data Dragon through `next/image`, with empty alt text and the name written beside them.

### Don't:
- **Don't** make anything resemble TFT or the Riot client: no navy and gold, no hexagon boards, frames or radar rings, no metallic borders, no splash art as decoration.
- **Don't** colour units, items or anything else by cost tier.
- **Don't** call the coaching grade a rank, rating, MMR or ELO, and don't build leaderboards or public scores.
- **Don't** put C or D grades, losses or mistakes in an alarm colour. Amber means "try again", and the palette has no red.
- **Don't** set Bungee in paragraphs, or bold or semibold (it has one weight).
- **Don't** add tracked uppercase eyebrow labels above headings, or use typed characters ("?", "+") as icons. Draw icons as SVG.
- **Don't** loop, pulse or spin anything, and don't override the global reduced-motion rule.
- **Don't** use the lemon glow outside S grades and the wordmark, or the buzzer edge on static elements.
- **Don't** outline resting tiles. Depth comes from the lit edge and the tonal steps; borders and rings mark state only.
