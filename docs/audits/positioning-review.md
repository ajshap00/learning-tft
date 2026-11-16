# Positioning review: every board's formation, checked against current-patch examples

Rewritten 2026-11-16 (third pass) after the formation-intent engine (`lib/boards/positioning.ts`, commit 4ea4cb3) was validated against inspected formation examples for patch 18.6. Each board below is the layout the /boards page shows (carry side left, the default). "Left to right" is as the player sees their own board, enemy ahead. Every layout passes `checkLayout`, the lone/split/wall geometry checks in `tests/boards-positioning.test.ts`, and raises no `reviewLayout` flag; the verdicts are judgment, not test results.

The verdict asks: would a strong player accept this as a starting position before scouting? "Question" marks a board where a strong player might well place something differently.

This file is internal. Source names appear only here and in `docs/rules/positioning.md`; no coordinate, layout or ordering from any source is stored anywhere in the repository, and the public site names no source.

## Audit fixes, 2026-11-16 (later the same day)

Five engine and data changes after an audit against the same 18.6 examples (owner-approved): a back-line unit whose trait rewards adjacent allies stays in the back row (Alune on both Morgana boards); the far back corner goes only to a support whose help reaches allies anywhere (Ivern), never to a damage dealer just to fill it; board intents may hold a melee carry back (Brambleback in the carry-side back corner on its own board; Morgana and Master Yi with Rengar in the third row); in a wall, tanks holding items lean to the carry side and tanks without items extend the wall to the far side; and a flag-only unit profile check (`data/sets/18/unit-profiles.json`, `lib/boards/profiles.ts`). 34 of the 42 boards moved at least one unit; each changed board below has an "Audit fixes" line, and the rendered rows are the new layout. Verdicts are unchanged.

## Summary

- **42 boards and variants reviewed.** Front shapes now: 16 lone, 23 wall, 3 split (before: 19 lone, 21 wall, 2 split).
- **18 formations changed, 24 kept.** 15 lone boards had their second line moved (engine change); 3 boards changed shape by new board intents (`da-18-warwick` lone to split, `da-18-ahri-3` lone to wall, `da-18-tristana-2` lone to wall); `da-18-azir` also gained a spread back line.
- **Meaningfully improved:** the 15 lone boards (the opening hits now land on the anchor, as the shape intends), `da-18-azir`, `da-18-ahri-3`, `da-18-tristana-2`, `da-18-warwick`.
- **Accept: 41. Question: 1** (`da-18-aphelios-4`, unverified Lunar trio). Four earlier Questions were settled by examples (`da-18-kayle-2`, `da-18-morgana`, `da-18-khazix`, and `da-18-azir`, `da-18-ahri-3` fixed).
- **Evidence levels:** verified example for 36 boards (exact lineup); verified for a close variant: 1 (`da-18-tristana-2`); insufficient (only a related or different-carry board): 3 (`da-18-ezreal-2`, `da-18-zyra-2`, `da-18-hecarim`); our interpretation only: 2 (`da-18-morgana-2`, `da-18-aphelios-4`).

## Evidence: what was inspected

- **TFT Academy (verified examples).** The comps page saved by the earlier import (`.cache/meta-boards/18-18.6/`, gitignored, patch 18.6) carries each public guide's final board with a board space per unit. 55 guides; 36 match one of our boards exactly by units (carry agreeing; Elderwood plant pieces, which we do not draw, set aside) and 2 more share at least 60% of units. These were read in a gitignored scratch folder for shape only and deleted afterwards. The pre-removal git snapshot (commit 83b0b65, `meta-boards.json` `hex`) turned out to be the same data, space for space: it is one source, not two.
- **MetaTFT.** The saved comps data (clusters, unit and item stats) has no board positions. Its live comps page renders in the browser and gave no formation data. Not inspected for positioning.
- **tactics.tools.** The saved team-compositions page data has no board positions. Not inspected for positioning.
- **Mobalytics.** The live page refuses automated fetching (HTTP 403); not worked around. Its guide text reached us only through the Roma research list (below). Not inspected for positioning.
- **Roma "TFT positioning research" (42 Operator replies, first pass).** Guide text only, mostly Mobalytics, no diagram read. Used as inferred evidence and cross-checked against the examples. No new items were created: the earlier replies showed the Operator cannot read formation pictures, and the gaps left (five boards without an exact example) are the ones guide text did not cover either.

## What the evidence changed, and why it works

1. **A lone front's second line waits two rows back, behind the anchor (engine).** Across nearly every verified lone board the other tanks stand well behind the anchor, mostly in the third row, never off to its sides in the second row as ours did. Our own reason, not the pattern: units attack the nearest enemy, and the set's tank role is "more likely to be targeted". A second-row hex on the flank is nearer some enemy starting spots than the middle of the front row is, so a tank waiting there draws the opening hits the anchor should take (counted on the hex grid during this review). From the third row, in the middle columns, the anchor is the nearest unit for every enemy and the second line joins fresh two or three steps later. Fighters, rushers and the melee carry on a lone front wait there too, for the same reason: with no tank in front of a second-row flank hex, a melee carry standing there would be the nearest unit for the enemies on that side (examples agree: they start such carries in the third row or deeper). This is an exception to the general "melee carry in the second row, behind a tank" rule, which still holds on every wall and split front. Kept from our own rules where examples differ: nobody touches the anchor (some examples stand a tank right behind it; one spell aimed at the anchor would catch both), and no tank stands beside a ranged carry.
2. **The lone front is not automatic for a hit-rewarding tank without a Gargoyle Stoneplate.** On the two boards where our rule made a lone front from a tank whose ability rewards hits but who holds no Stoneplate (`da-18-ahri-3`, `da-18-tristana-2`), the inspected examples use a wall, and guide text ties solo Sett to the Stoneplate. `da-18-ashe-2` is the same case, yet its example keeps the lone front, so this is not a general rule: two board intents, each with its reason.
3. **A melee carry with a flank tank (`da-18-warwick`).** The example opens Warwick's lane with Malphite on his flank and the rest on the far side, which is our split shape for a range-1 carry. Board intent: split.
4. **Wide back lines keep gaps (`da-18-azir`).** Five casters with gaps, one in the third row, as the example shows and as our splash rule says. Board intent: spread. The engine's spread now weighs the third row equally with the back row, never sets anyone beside the carry, and counts only back-line units (ranged units working from the back rows) as a clump, so a lone front's second line in the third row is not mistaken for one.

## Unresolved disagreements (kept on our side)

- **Brambleback's start** (`da-brambleback18`): settled 2026-11-16 (owner): a board intent (`carrySpot: back-corner`) now starts it in the carry-side back corner, out of the opening attacks; its leap at the next target after each takedown carries it in.
- **Attack-damage Nidalee** (`da-18-sivir`, `da-18-aphelios-2`; also `da-18-sivir-2`): examples start the melee cougar on the carry-side edge further back, like a leaper. Our data gives her no leap (her line only says she turns into a melee assassin), so she stands as a fighter. On `da-18-sivir-2` the lone-front rule now puts her on the carry-side edge of the third row anyway.
- **Caitlyn's back line** (`da-18-caitlyn`): the example packs three ranged units in the corner; our intent keeps them spread against splash.
- **Anchor column**: several examples set the lone anchor one hex toward the carry side; we keep the middle (the shape's definition).
- **Small back-line and front-row choices** (Kog'Maw beside Sivir, Xayah beside Mama Beak, Diana in the front row on Fae Xayah, Kennen in the front row on Elderwood Draven, gaps in some walls): left to our score; none changes the shape.

## Originality check

Each board's layout was compared with its example in scratch only, both orientations, before and after the changes: the highest overlap is 6 of 9 units on the same space (`da-draven18`, `da-18-zyra`, walls our rules reach on their own; `da-18-akali-ad` 5 of 7), and no board matches its example one to one. The numbers are not kept beyond this summary.

## Boards

### Riftbeast Brambleback (`da-brambleback18`)

Carry Brambleback; main tank Krug. Formation: lone front, carry spot back-corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Brambleback (the melee carry), Elder Dragon and Gnar wait in the third row too; Brambleback on the carry-side edge.
- Audit fixes (2026-11-16): Pebbles from the back row, carry-side corner to the back row, carry side; Brambleback from the third row, carry-side edge to the back row, carry-side corner; Elder Dragon from the third row, carry side to the third row, carry-side edge.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High on the front; medium on Brambleback's spot.
- Disagreements: Settled 2026-11-16 (owner): a board intent (`carrySpot: back-corner`) starts Brambleback in the carry-side back corner, as the example does; its leap at the next target after each takedown carries it into the fight. Guide text: Group Hug's clump (augment only) and Taric's pairing (a trait drag) are not placements.
- Owner's hand (2026-11-16): the owner moved Murkwolf one hex down (to the third row, beside Elder Dragon) and put the Sentinel in the hex right of Gnar (`ownerMoves` in formation-intents.json, applied after the engine).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Krug.
  - Third row: Elder Dragon, Murkwolf, Taric, Gnar, Sentinel.
  - Back row: Brambleback, Pebbles.

**Accept.**

### Vanguard Alune (`da-18-alune`)

Carry Alune; main tank Sentinel. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Fiddlesticks from the front row, carry-side edge to the front row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example leaves gaps in its front row; we keep one contiguous wall (gaps let enemies walk through). Same shape otherwise.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Lillia, Fiddlesticks, Rakan.
  - Second row: Diana, Morgana.
  - Third row: empty.
  - Back row: Alune, Ivern.

**Accept.**

### Adaptor Master Yi (`da-18-masteryi-ad`)

Carry Master Yi; main tank Vi. Formation: split front, carry spot corner, back line by score (read from the units: a range-1 carry). Before this pass: split front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High: the example has the same split shape.
- Disagreements: None on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Vi, Yorick, Krug, Sett.
  - Second row: Master Yi.
  - Third row: empty.
  - Back row: Kog'Maw, Nidalee.

**Accept.**

### Invoker Ahri (`da-18-ahri`)

Carry Ahri; main tank Sentinel. Formation: lone front, carry spot inner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Morgana waits there too.
- Audit fixes (2026-11-16): Pebbles from the back row, far corner to the back row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (Mobalytics, via Roma) for Ahri a step in.
- Confidence: High.
- Disagreements: The example stands some tanks directly behind Sentinel, touching it; we keep nobody touching the anchor (one spell aimed at it would catch them). The example puts Karma in the corner beside Ahri's spot; we leave Karma to the score.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel.
  - Second row: empty.
  - Third row: Morgana, Taric, Sett, Krug.
  - Back row: Ahri, Karma, Pebbles.

**Accept.**

### Elderwood Draven (`da-draven18`)

Carry Draven; main tank Maokai. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Alistar from the front row, carry-side edge to the front row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High.
- Disagreements: The example stands Kennen in the front row; we keep him one row back as a rusher. Same wall.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Maokai, Taric, Amumu, Alistar.
  - Second row: Kennen, Gnar.
  - Third row: empty.
  - Back row: Draven, Ezreal, Ivern.

**Accept.**

### Blossom Master Yi (`da-18-masteryi-ad-2`)

Carry Master Yi; main tank Vi. Formation: split front, carry spot held-back, back line by score (read from the units: a range-1 carry). Before this pass: split front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Master Yi from the second row, carry-side edge to the third row, carry-side edge; Rengar from the third row, carry-side edge to the second row, carry-side edge.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High on the front.
- Disagreements: Settled 2026-11-16 (owner): a board intent (`carrySpot: held-back`) starts Master Yi in the third row; his burst of speed on each takedown carries him in.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Vi, Yorick, Sett, Krug.
  - Second row: Rengar.
  - Third row: Master Yi.
  - Back row: Nidalee.

**Accept.**

### Riftbeast Draven (`da-draven18-2`)

Carry Draven; main tank Maokai. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Amumu from the front row, carry-side edge to the front row, far side; Ivern from the back row, carry side to the back row, far corner.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None on shape. Draven "in a line with the most enemies" (guide text) depends on the opponent.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Maokai, Sentinel, Taric, Amumu.
  - Second row: Elder Dragon, Kennen.
  - Third row: empty.
  - Back row: Draven, Ivern.

**Accept.**

### Elderwood Mama Beak (`da-crimsonraptor18`)

Carry Mama Beak; main tank Hecarim. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Alistar from the front row, carry-side edge to the front row, far side; Zyra from the back row, far corner to the back row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High.
- Disagreements: The example puts Xayah next to Mama Beak; the score leaves a gap. Minor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim, Krug, Sentinel, Alistar.
  - Second row: empty.
  - Third row: empty.
  - Back row: Mama Beak, Xayah, Zyra.

**Accept.**

### Blossom and Brawler Ahri (`da-18-ahri-2`)

Carry Ahri; main tank Sett. Formation: wall front, carry spot inner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Fiddlesticks from the front row, carry-side edge to the front row, far side; Yorick from the front row, far side to the front row, far edge.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (Mobalytics) agrees on Zyra in the corner, Ahri a step in.
- Confidence: High.
- Disagreements: None.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett, Lillia, Taric, Fiddlesticks, Rakan, Yorick.
  - Second row: Gnar.
  - Third row: empty.
  - Back row: Zyra, Ahri.

**Accept.**

### Solar Karma (`da-karma18`)

Carry Karma; main tank Sejuani. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards).
- Audit fixes (2026-11-16): small moves within the same zones.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High: the example keeps Leona and Yorick well behind Sejuani.
- Disagreements: The example sets the second line toward the far side and Yunara one row ahead of Karma; we keep the second line behind the anchor and Yunara beside Karma (a secondary carry behind the same front).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sejuani.
  - Second row: empty.
  - Third row: Yorick, Leona.
  - Back row: Karma, Yunara, Kayle, LeBlanc, Azir.

**Accept.**

### Elderwood Aphelios (`da-18-aphelios`)

Carry Aphelios; main tank Hecarim. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Ornn from the front row, carry-side edge to the front row, far side; Xayah from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (the example also draws Elderwood plants we do not draw: shape only).
- Confidence: High.
- Disagreements: None on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim, Lillia, Alistar, Ornn.
  - Second row: Diana, Gnar.
  - Third row: empty.
  - Back row: Aphelios, Ezreal, Xayah.

**Accept.**

### Invoker Teemo (`da-18-teemo`)

Carry Teemo; main tank Alistar. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Morgana waits there too.
- Audit fixes (2026-11-16): Veigar from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High.
- Disagreements: The example sets Alistar one hex toward the carry side of the middle; we keep the anchor in the middle.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Alistar.
  - Second row: empty.
  - Third row: Morgana, Hecarim, Sentinel, Kobuko.
  - Back row: Teemo, LeBlanc, Veigar.

**Accept.**

### Adaptor Sivir (`da-18-sivir`)

Carry Sivir; main tank Amumu. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Shen from the front row, carry-side edge to the front row, far side; Kog'Maw from the back row, far corner to the back row, carry side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High on the wall; medium on Nidalee.
- Disagreements: The example starts the attack-damage Nidalee (a melee assassin) on the carry-side edge, further back; our data gives her no leap, so she stands as a fighter in the second row. Unresolved. The example also puts Kog'Maw beside Sivir; the score sends the bare Kog'Maw to the far corner.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Lillia, Sentinel, Shen, Rakan.
  - Second row: Nidalee.
  - Third row: empty.
  - Back row: Sivir, Kog'Maw.

**Accept.**

### Sprykin Azir (`da-18-azir`)

Carry Azir; main tank Rammus. Formation: lone front, carry spot corner, back line spread (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). New board intent: a spread back line (gaps between the five casters; one uses the third row).
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High: the example also leaves gaps in a five-caster back line.
- Disagreements: None left. The earlier Question (three casters side by side) is fixed.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus.
  - Second row: empty.
  - Third row: Zyra, Fiddlesticks.
  - Back row: Azir, Veigar, Teemo, Soraka.

**Accept.**

### Vanguard Elise (`da-18-elise`)

Carry Elise; main tank Sentinel. Formation: lone front, carry spot corner, back line by score (read from the units: the carry is a tank). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Morgana and Diana wait there too; Alune moves to the back row.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example stands Sentinel directly behind Elise, touching her; we keep nobody touching the anchor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Elise.
  - Second row: empty.
  - Third row: Morgana, Diana, Hecarim, Sentinel.
  - Back row: Cassiopeia, Alune.

**Accept.**

### Spellweaver Veigar (`da-18-veigar`)

Carry Veigar; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards).
- Audit fixes (2026-11-16): Cassiopeia from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High: the example also keeps the second line two rows back.
- Disagreements: None on shape. Veigar opposite the enemy's main tank (guide text) depends on the opponent.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: empty.
  - Third row: Rek'Sai, Alistar, Fiddlesticks.
  - Back row: Veigar, LeBlanc, Cassiopeia.

**Accept.**

### Adaptor Aphelios (`da-18-aphelios-2`)

Carry Aphelios; main tank Amumu. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Varus from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High on the wall; medium on Nidalee and the carry spot.
- Disagreements: The example starts the attack-damage Nidalee in the back corner and Aphelios a step in; we keep Aphelios in the corner and Nidalee as a fighter (no leap in our data). Unresolved.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Sentinel, Vi.
  - Second row: Nidalee, Diana.
  - Third row: empty.
  - Back row: Aphelios, Kog'Maw, Varus.

**Accept.**

### Juggernaut and Primal Zyra (`da-18-zyra`)

Carry Zyra; main tank Amumu. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Yorick from the front row, far side to the front row, far edge; Scuttlecrab from the front row, carry-side edge to the front row, far side; Ivern from the back row, carry side to the back row, far corner.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Maokai, Vi, Scuttlecrab, Rakan, Yorick.
  - Second row: empty.
  - Third row: empty.
  - Back row: Zyra, Nidalee, Ivern.

**Accept.**

### Summoner Malphite (`da-18-malphite`)

Carry Zyra; main tank Malphite. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Kennen waits there too.
- Audit fixes (2026-11-16): Azir from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (the site names Malphite as the main champion; same units).
- Confidence: High.
- Disagreements: The example keeps Kennen in the back row; we keep him in the third row (a rusher starts near the crowd).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite.
  - Second row: empty.
  - Third row: Kennen, Fiddlesticks, Amumu, Yorick.
  - Back row: Zyra, Soraka, Azir.

**Accept.**

### Solar Akali (`da-18-akali-ad`)

Carry Akali; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Akali (the melee carry) moved from the second row to the third row on the carry-side edge, with Camille (a melee secondary carry) beside her.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (Mobalytics) put Leona and Sejuani beside Ornn, which the example does not.
- Confidence: High.
- Disagreements: None left on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: empty.
  - Third row: Akali, Camille, Sejuani, Leona.
  - Back row: Varus, Kayle.

**Accept.**

### Riftbeast Sivir (`da-18-sivir-2`)

Carry Sivir; main tank Malphite. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Nidalee now waits in the third row on the carry side.
- Audit fixes (2026-11-16): Kog'Maw from the back row, far corner to the back row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None on shape. Krug on the Blackthorn hex (guide text) is a sacrifice, not a board spot.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite.
  - Second row: empty.
  - Third row: Nidalee, Krug, Sentinel, Rek'Sai.
  - Back row: Sivir, Cinderling, Kog'Maw.

**Accept.**

### Juggernaut Ashe (`da-18-ashe`)

Carry Ashe; main tank Amumu. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Vi from the front row, carry-side edge to the front row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Taric, Maokai, Vi, Rakan.
  - Second row: empty.
  - Third row: empty.
  - Back row: Ashe, Sivir, Ivern.

**Accept.**

### Executioner Ezreal (`da-18-ezreal`)

Carry Ezreal; main tank Sett. Formation: wall front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Ornn from the front row, carry-side edge to the front row, far side; Soraka from the back row, far corner to the back row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High on the front.
- Disagreements: The example spreads the back row with gaps; we keep Ezreal and Ahri side by side (Ahri is a secondary carry behind the same front). Minor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett, Fiddlesticks, Alistar, Ornn.
  - Second row: empty.
  - Third row: empty.
  - Back row: Ezreal, Ahri, Yunara, Soraka.

**Accept.**

### Fae and Sprykin Tristana (`da-18-tristana`)

Carry Tristana; main tank Rammus. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards).
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus.
  - Second row: empty.
  - Third row: Lillia, Vi, Kobuko, Rakan.
  - Back row: Tristana, Sivir.

**Accept.**

### Solar and Elderwood Kayle (`da-18-kayle`)

Carry Kayle; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards).
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only); guide text (Mobalytics): "solo-frontline Ornn".
- Confidence: High.
- Disagreements: The example stands some tanks directly behind Ornn; we keep nobody touching the anchor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: empty.
  - Third row: Leona, Sejuani, Rakan, Hecarim.
  - Back row: Kayle, Xayah.

**Accept.**

### Defender Cassiopeia (`da-18-cassiopeia`)

Carry Cassiopeia; main tank Rammus. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Leona from the front row, far side to the front row, far edge; Ornn from the front row, carry-side edge to the front row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: None.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus, Fiddlesticks, Lillia, Ornn, Shen, Leona.
  - Second row: empty.
  - Third row: empty.
  - Back row: Cassiopeia.

**Accept.**

### Juggernaut Caitlyn (`da-18-caitlyn`)

Carry Caitlyn; main tank Scuttlecrab. Formation: lone front, carry spot corner, back line spread (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards).
- Audit fixes (2026-11-16): Tristana from the back row, far corner to the back row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High on the front; medium on the back line.
- Disagreements: The example packs Caitlyn, Sivir and Tristana side by side in the corner; our intent keeps them spread so one blast cannot hit all three. Kept: our principle, unresolved.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Scuttlecrab.
  - Second row: empty.
  - Third row: Vi, Sejuani, Rakan.
  - Back row: Caitlyn, Sivir, Tristana.

**Accept.**

### Fae Xayah (`da-18-xayah`)

Carry Xayah; main tank Rakan. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Leona from the front row, carry-side edge to the front row, far side; Diana from the second row, carry side to the second row, middle; Tristana from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example puts Diana in the front row; we keep her one row back. Minor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rakan, Sejuani, Lillia, Leona.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Xayah, Kayle, Tristana.

**Accept.**

### Solar and Inferno Kayle (`da-18-kayle-2`)

Carry Kayle; main tank Sejuani. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Diana waits there too.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (Mobalytics) wanted Leona hit first.
- Confidence: High: the example also has Sejuani alone in front.
- Disagreements: The earlier Question (Leona first) is settled by the example, which agrees with Sejuani's items.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sejuani.
  - Second row: empty.
  - Third row: Diana, Leona, Shen, Amumu.
  - Back row: Kayle, Varus, Aphelios.

**Accept.**

### Blackthorn Warwick (`da-18-warwick`)

Carry Warwick; main tank Malphite. Formation: split front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front (now split). `checkLayout`: ok; review flags: none.

- What changed: Lone front replaced by a split (new board intent): Malphite in front of Warwick's side, Krug and Rek'Sai on the far side; Warwick right behind Malphite.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (TFT Academy and Mobalytics, via Roma) said Malphite alone up front.
- Confidence: Medium: the example's shape is a carry-side front, but it is a Blackthorn board whose sacrifice hex we do not draw.
- Disagreements: Guide text says "Malphite alone up front"; the example, which we could inspect, shows him on Warwick's flank with others on the far side. We follow the example and our split rule for a range-1 carry.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite, Rek'Sai, Krug.
  - Second row: Warwick, Brambleback, Akali.
  - Third row: Murkwolf.
  - Back row: Azir.

**Accept.**

### Blossom Ashe (`da-18-ashe-2`)

Carry Ashe; main tank Sett. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: Second line moved from the second row off the anchor's sides to the third row behind it (engine change, all lone boards). Elder Dragon, Gnar and Kennen wait there too.
- Audit fixes (2026-11-16): Cinderling from the back row, far corner to the back row, carry side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example stands Amumu directly behind Sett, touching him; we keep nobody touching the anchor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett.
  - Second row: empty.
  - Third row: Elder Dragon, Kennen, Yorick, Amumu, Gnar.
  - Back row: Ashe, Cinderling.

**Accept.**

### Vanguard Aphelios (`da-18-aphelios-3`)

Carry Aphelios; main tank Sentinel. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Mama Beak from the back row, far corner to the back row, middle.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example puts Mama Beak beside Aphelios and Zyra in the far corner; the score puts Zyra beside him (the Lunar adjacency bonus).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Hecarim.
  - Second row: Diana, Brambleback.
  - Third row: empty.
  - Back row: Aphelios, Zyra, Mama Beak.

**Accept.**

### Invoker Morgana (`da-18-morgana`)

Carry Morgana; main tank Sentinel. Formation: wall front, carry spot held-back, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Pebbles from the back row, carry side to the back row, carry-side corner; Kog'Maw from the back row, far side to the back row, carry side; Brambleback from the second row, carry side to the second row, carry-side edge; Morgana from the second row, carry-side edge to the third row, carry side; Alune from the third row, carry side to the back row, carry side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The earlier Question (the carry-side back corner empty) is settled: the example leaves it empty too. Settled 2026-11-16 (owner): a board intent (`carrySpot: held-back`) starts Morgana a row deeper, so the enemy bunches on the front line before her blast and zone arrive.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Hecarim.
  - Second row: Brambleback, Diana.
  - Third row: Morgana.
  - Back row: Pebbles, Alune, Kog'Maw.

**Accept.**

### Elderwood Ezreal (`da-18-ezreal-2`)

Carry Ezreal; main tank Hecarim. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Ornn from the front row, carry-side edge to the front row, far side.
- Evidence: Insufficient: only a related board (half the units shared) was inspected; guide text (Mobalytics) only on plant spots.
- Confidence: Medium (general rules).
- Disagreements: None known.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim, Fiddlesticks, Alistar, Ornn.
  - Second row: Kennen.
  - Third row: empty.
  - Back row: Ezreal, LeBlanc, Soraka, Xayah.

**Accept.**

### Vanguard Morgana (`da-18-morgana-2`)

Carry Morgana; main tank Sentinel. Formation: wall front, carry spot held-back, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Alune from the third row, middle to the back row, carry side; Morgana from the second row, carry-side edge to the third row, carry side.
- Evidence: Our interpretation: no matching example (the nearest is a different carry's board); no usable guide text.
- Confidence: Medium (general rules).
- Disagreements: None known.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Elise.
  - Second row: Diana, Elder Dragon.
  - Third row: Morgana.
  - Back row: Cassiopeia, Alune.

**Accept.**

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`)

Carry Ahri; main tank Sett. Formation: wall front, carry spot inner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front (now wall). `checkLayout`: ok; review flags: none.

- What changed: Lone front replaced by a wall (new board intent): Sett, Vi and Yorick side by side in the front row.
- Audit fixes (2026-11-16): small moves within the same zones.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6); guide text (Mobalytics) ties a solo Sett to a Gargoyle Stoneplate, which he does not hold here.
- Confidence: High: the example and the guide text agree.
- Disagreements: None left. The earlier Question is fixed. The example spreads its three tanks with gaps; we keep them contiguous.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett, Vi, Yorick.
  - Second row: Gnar.
  - Third row: empty.
  - Back row: Ashe, Ahri, Karma, Sivir, Zyra.

**Accept.**

### Juggernaut and Hunter Zyra (`da-18-zyra-2`)

Carry Zyra; main tank Maokai. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Sivir from the back row, far corner to the back row, far side; Yorick from the front row, far side to the front row, far edge; Scuttlecrab from the front row, carry-side edge to the front row, far side.
- Evidence: Insufficient: only a related board (half the units shared) was inspected; guide text (TFT Academy, Mobalytics) on the Juggernaut front.
- Confidence: High (same wall as the verified Juggernaut Zyra board).
- Disagreements: None.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Maokai, Amumu, Vi, Scuttlecrab, Sejuani, Yorick.
  - Second row: empty.
  - Third row: empty.
  - Back row: Zyra, Ashe, Sivir.

**Accept.**

### Sprykin Veigar (`da-18-veigar-2`)

Carry Veigar; main tank Rek'Sai. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Teemo from the back row, far corner to the back row, carry side; Rammus from the front row, carry-side edge to the front row, far side.
- Evidence: Verified example (TFT Academy, exact board, patch 18.6)
- Confidence: High.
- Disagreements: The example leans its front to the far side with a rusher behind; we lean to the carry side. Minor.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rek'Sai, Kobuko, Sett, Rammus, Fiddlesticks.
  - Second row: Gnar.
  - Third row: empty.
  - Back row: Veigar, Teemo.

**Accept.**

### Fae and Defender Tristana (`da-18-tristana-2`)

Carry Tristana; main tank Rammus. Formation: wall front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front (now wall). `checkLayout`: ok; review flags: none.

- What changed: Lone front replaced by a wall (new board intent): Rammus with Vi, Lillia and Rakan in one front row.
- Audit fixes (2026-11-16): Rakan from the front row, carry-side edge to the front row, far side; Sivir from the back row, far corner to the back row, carry side.
- Evidence: Verified for a close variant (TFT Academy: the same board plus Kobuko); guide text (Mobalytics) Rammus alone as rider.
- Confidence: Medium: the closest example uses a wall; the variant without Rengar uses a lone front, and Rammus here holds no Gargoyle Stoneplate.
- Disagreements: Guide text describes Rammus alone; the inspected example with Rengar shows a wall. Rengar's side (guide text) depends on the opponent.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus, Lillia, Vi, Rakan.
  - Second row: Rengar.
  - Third row: empty.
  - Back row: Tristana, Sivir.

**Accept.**

### Solar Aphelios (`da-18-aphelios-4`)

Carry Aphelios; main tank Maokai. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Sejuani from the front row, carry-side edge to the front row, far side.
- Evidence: Our interpretation: no matching example; a related board (under half the units) also keeps Aphelios with a Lunar partner beside him.
- Confidence: Medium.
- Disagreements: Aphelios, Kayle and Alune stand side by side for the Lunar bonus; one blast can hit all three. Unverified.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Maokai, Taric, Fiddlesticks, Sejuani, Leona.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Aphelios, Kayle, Alune.

**Question.**

### Elderwood Hecarim (`da-18-hecarim`)

Carry none; main tank Hecarim. Formation: wall front, carry spot corner, back line by score (read from the units: default wall). Before this pass: wall front. `checkLayout`: ok; review flags: none.

- What changed: None.
- Audit fixes (2026-11-16): Diana from the second row, carry side to the second row, middle; Ornn from the front row, carry-side edge to the front row, far side.
- Evidence: Insufficient: the nearest example has a different carry; guide text (Mobalytics): Hecarim toward the enemy carry, which depends on the opponent.
- Confidence: Medium (general rules).
- Disagreements: None known.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim, Fiddlesticks, Alistar, Ornn.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Ezreal, LeBlanc, Soraka.

**Accept.**

### Elderwood Kha'Zix (`da-18-khazix`)

Carry Kha'Zix; main tank Hecarim. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). Before this pass: lone front. `checkLayout`: ok; review flags: none.

- What changed: None (Hecarim is the only tank, so there is no second line to move).
- Evidence: Verified example (TFT Academy, exact board, patch 18.6) (plants drawn: shape only).
- Confidence: High on the front.
- Disagreements: The example starts Diana in the back row; our units' reading keeps her near the front, touching an ally (her trait rewards adjacent allies). The earlier Question (a thin front) is answered by the example, which is just as thin.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim.
  - Second row: Kha'Zix.
  - Third row: Rengar, Diana.
  - Back row: Aphelios, LeBlanc, Ezreal.

**Accept.**
