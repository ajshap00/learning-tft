# Design Resources — What to Use for Learning TFT

Chosen from the owner's reference list on 2026-11-10. Only five entries were opened and checked (impeccable, hallmark, open-design, beUI, iconly). The rest are judged from their one-line descriptions and are marked "not checked".

## Use

| Resource | Use it for | When |
|---|---|---|
| **Anthropic skills: frontend-design** (github.com/anthropics/skills) | Baseline design guidance for Claude Code when building any screen | Milestone 1 onward |
| **impeccable** (github.com/pbakaus/impeccable) | Design review loop inside Claude Code: `/impeccable critique`, `/impeccable polish`, `/impeccable onboard`, `/impeccable audit` | After each screen is built |
| **beUI** (beui.dev) | Animated React components. Matches the stack: React 19, Tailwind 4, shadcn-compatible, MIT license for the free library. Useful parts: Timeline, Line and Sparkline charts, Collapsible, Sortable List | Lesson player, timeline, match detail |
| **Mobbin** (mobbin.com, not checked) | Real app screens to study: onboarding flows, lesson players in learning apps, progress and streak screens | Before designing each screen |
| **60fps.design** (not checked) | Motion reference for small moments: correct answer, lesson complete, grade reveal | Milestones 1 and 3 |

## Use later, for the landing page only

| Resource | Use it for |
|---|---|
| **hallmark** (github.com/Nutlope/hallmark) | Alternative to impeccable aimed at web pages. Try `/hallmark audit` on the landing page. Do not run it alongside impeccable on the same screens: two sets of design rules will conflict. |
| **godly.website**, **landdding.com** (not checked) | Landing page inspiration |
| **footer.design** (not checked) | Footer layout, which must carry the Riot disclaimer |
| **fontinlogo.com**, **logotouse.com** (not checked) | Logo and typeface ideas when naming and branding the app. Inspiration only, never copy a brand's logo. |

## Skip

| Resource | Why |
|---|---|
| open-design | A full separate design workspace with its own app and agent setup. Too much tooling for one small app. |
| huashu design (not checked) | One-prompt finished designs. Overlaps with the skills above. |
| modulify.ai, modulify templates, motionin.design (not checked) | Separate site builders. The app is being built in Claude Code. |
| iconly.design | A gallery of other companies' app icons shown for editorial use, not an icon set that can be shipped. Fine for app-icon inspiration. For interface icons use an open-licensed set such as Lucide. |
| on.design, recent.design, wonderlist.design, posts.design, backgrounds.supply (not checked) | General inspiration. Not needed for version 1. |
| sent.dm, paperanimation.ai (not checked) | SMS and paper animation. Not relevant. |

## Setup notes for Claude Code

- impeccable: run `npx impeccable install` in the repository, reload, then `/impeccable init`. Read the hook it installs before accepting it. Its README warns that hooks can run even when the model's commands are denied, and that live mode's Apply can launch the `claude` CLI with permission checks off. Do not use live mode Apply.
- beUI: install single components with the shadcn CLI, for example `npx shadcn add @beui/button`. Add only what a screen needs. Keep the MIT notice. Do not buy Pro for version 1.
- Charts: `technical-spec.md` names Recharts. Try beUI's Line chart first for the timeline. Keep Recharts if beUI's chart cannot show several series with a rolling average.

## Design rules for this app

- Must not look like TFT or the Riot client. Riot's policy says products cannot closely resemble Riot's games or products in style or function. Own colors, own typeface, no Riot logos, no copied in-game UI frames.
- Game art (unit and item images) only from Riot's official asset sources (Data Dragon), used to identify things: in match history and, since 2026-11-11, in lesson visuals (a unit to upgrade, item parts to combine).
- Audience is beginners: one idea at a time, large type, one main button per screen. Engaging is fine (owner, 2026-11-11): the site should be eye-catching and stimulating, not calm.
- Phone first for the lesson player and the game companion. Desktop first for match detail and timeline.
- Motion: authored and generous (owner allowed much more motion on 2026-11-11). One entrance per screen, interactive visuals that react, tile flips; nothing loops forever, and reduced motion is respected.
- Dark is allowed (owner, 2026-11-11). The current world is "Studio Board" (`docs/design-system.md`).
- Grades use letter plus color plus label, never color alone.

## Game references (owner, 2026-11-12)

What the owner pointed at, and how each is used. None of them is copied.

- `tactics.tools/info/units` and `tftacademy.com/learn/new-set`: what a set reference shows (units by cost with traits, trait breakpoints, item recipes). We do not scrape them. The same facts come from the game's own files: names, costs and pictures from Riot's Data Dragon, and unit traits, trait breakpoints and item recipes from CommunityDragon (`raw.communitydragon.org`), saved by `npm run fetch-set-data` into `data/sets/{set}/set-details.json`. Only IDs and numbers are kept from CommunityDragon. Ability, item and trait descriptions there are templates with placeholders, so they are not shown.
- Board positions are never imported from any site (owner, 2026-11-16): every board picture is placed by our own rules in `lib/boards/positioning.ts` (rows per job from the role chart lesson), and the fetch scripts keep only units, stars and items.
- Behance "Teamfight Tactics UI Design" (desktop, 2021) and `interfaceingame.com` (mobile, current): where things sit on the game screen. Used to lay out the game-screen picture (`components/game/GameScreen`). The first version was plain labelled boxes; the owner asked for the real look instead (2026-11-12), so it is now drawn with real units, trait icons and items in the game's arrangement. Riot's rule that a product must not resemble its games is why this stays inside lesson and cheat-sheet pictures, labelled as a made-up moment, while the site's own screens keep their own look. A real screenshot can replace the drawing only if it is the owner's own (no streamers' footage).
- The owner's own screenshot of a game (1920x1080, 2026-11-12): the reference for the redraw of the game-screen picture (stage tracker with round icons and timer line, the item column at the far left edge, trait rows with hexagon badges and breakpoint ladders, unit health and mana bars, the team-size mark on the board, the player list with tactician portraits and level badges, the navy shop panel with level and XP, shop odds strip, gold tab, streak and shop cards). Everything is still drawn in code from set data; no artwork is traced. The file is not stored in the repo because it shows other players' names, and no name from it is used anywhere.

Where the set details show up: the cheat sheet (`/cheat-sheet`: screen map, item recipes, traits, units by cost), the game page (each unit's traits; "next step at N" on active traits), the Items lesson (a real recipe) and "Where it is on your screen" in each lesson.

## Line to add to CLAUDE.md

```
## Design
- Read docs/design-resources.md before building or restyling a screen.
- After finishing a screen, run /impeccable critique on it and fix the top issues.
- The interface must not resemble TFT or the Riot client.
```
