# Positioning review: every board as the engine places it

Rewritten 2026-11-16 after `lib/boards/positioning.ts` was reworked from a fixed recipe into candidate formations plus scoring (`docs/rules/positioning.md`). Each board below is the layout the /boards page shows (carry side left, the default). "Left to right" is as the player sees their own board, enemy ahead. Every layout passes `checkLayout` and raises no review flag (`reviewLayout`); the verdicts below are judgment, not test results.

The verdict asks one question: would a strong player accept this as a starting position before scouting? "Question" marks a board where a strong player might well place something differently; the reason is given.

## Summary

Re-evaluated later on 2026-11-16 after two owner corrections: (1) default formations only, with no unit set beside the carry as a guard (the "sturdy back-line unit beside the carry" option and its score bonus were removed), and (2) build profiles (`docs/rules/positioning.md`, "Build profiles"): Nidalee plays its attack damage build as a melee assassin and its ability power build as a ranged unit, chosen by its items on each board. Boards whose layout changed: `da-18-masteryi-ad`, `da-18-masteryi-ad-2`, `da-18-zyra` (Nidalee to the back row, ability power build), `da-18-azir` (carry one hex in), `da-18-aphelios-3` (the far-corner unit and the carry's neighbor swapped); `da-18-alune`, `da-18-aphelios-2`, `da-18-aphelios-4` and three advanced quiz scenarios kept their spots but the carry's neighbor now reads as a position effect (adjacency bonus), not cover. The five Nidalee boards are no longer questions: each build's spot is what its data says.

- 42 boards: 0 failing `checkLayout`, 0 review flags.
- **Accept: 32. Question: 10** (`da-18-azir`, `da-karma18`, `da-18-khazix`, `da-draven18-2`, `da-18-zyra`, `da-18-kayle-2`, `da-18-morgana`, `da-18-morgana-2`, `da-18-elise`, `da-18-aphelios-4`). Three (Azir, Karma, Kha'Zix) are thin or back-heavy because of the lineup, not the placement.
- "0 review flags" is weak evidence on its own: the flag thresholds were set while looking at these same boards. The verdicts are the real review.
- Accepted trade on about a dozen boards: with three or four tanks the wall starts one hex in, so the carry-side edge hex in front of a corner carry is empty. The main tank stands one hex in to cover both the corner and the middle, and units target the nearest enemy, so enemies meet it first. A strong player might fill the edge instead; it depends on the opponent.
- Gone from every board: tanks standing in the back row as the carry's cover (17 boards before), melee units waiting in the back row (Nidalee, Brambleback and Diana before), a range-2 fighter (Elder Dragon) standing in the back, and the carry's neighbor chosen only to have one.

## What made the old formations weak

- **One template.** Every ranged carry went to the back-left corner, and the code always found it a neighbor. With no sturdy back-line unit, it pulled a "spare" tank out of the front line (17 boards), or put a melee unit with items in the back row, where it waited for enemies to arrive.
- **Roles instead of facts.** A unit's job decided its row even when its data said otherwise: a melee "marksman" stood in the back row, a range-2 fighter with three items guarded the carry from the back.
- **No sense of the whole.** Each rule placed units one at a time, so nothing weighed a thinner front against a guarded carry, or noticed that a secondary carry with three items was treated as filler.
- **Steps that didn't match the picks.** "Protect your carry" highlighted a tank brought back from the front; secondary carries showed up under "Fill the rest".

## What the engine does now (short)

Each unit gets a part from its data (front line, fighter, leaper, rusher, back line; range in hexes decides over the job), plus the carry and secondary carries. The engine builds a fixed set of candidates (fighters in the wall or behind it; the wall leaning to the carry side or centered; the carry in the corner, one or two hexes in, or the third row; who stands beside a ranged carry; the far corner or not), drops any that break a hard rule, and keeps the highest score. Factors and weights are in `docs/rules/positioning.md`.

## Comparison with competitive positioning

What could be checked (2026-11-16):

- **Live pages.** TFT Academy comp pages were readable, but their "Positioning Example" is a picture: the text has no rows or hexes, so nothing could be confirmed from it. MetaTFT returned no content to an automated reader (the page needs JavaScript; one attempt was reset). Mobalytics refused automated reading (HTTP 403) and was not tried again. **No live page confirmed any layout.**
- **Local snapshot** (allowed by the owner): the pre-removal copy of the boards' competitive starting positions in the git history (TFT Academy, MetaTFT and tactics.tools), read with `git show` into a gitignored folder, summarized as principles only, and deleted. No position from it is stored anywhere or was used to tune a weight.

Principles the snapshot supports, which the engine now follows:

- With many tanks, all of them stand in one wide front row; none is pulled back to guard the carry.
- The main carry starts in a back corner on most boards.
- A secondary ranged carry usually stands next to the main carry.
- A support whose help reaches anywhere, or a low-value ranged unit, takes the far back corner.
- Melee carries start on the flank of the second or third row, often with a leaper beside them on the edge.

Where competitive examples differ from the engine (informed reasoning, not verified per board):

- **Layered front lines.** Several snapshot boards keep only the item tank fully forward and the other tanks a row or two back on the carry side. The engine always builds one wall; see "Left out on purpose" in the rules.
- **Melee "marksman" beside the carry.** The snapshot often kept such a unit near the carry; the engine first sent it to the second row because its saved range is melee. It now reads the unit's build profile: ranged with ability power items (back rows), melee with attack damage items (second row).
- **Carry one hex in.** A caster whose spell aims at groups sometimes starts a hex or two in from the corner. The engine can choose that, but its score rarely does.

Everything else in this review is our own reasoning from the mechanics in the rules page.

## Boards

### Riftbeast Brambleback (`da-brambleback18`)

Carry Brambleback; main tank Krug; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Krug, Taric, Sentinel.
- Second row, left to right: Brambleback, Elder Dragon, Gnar.
- Third row, left to right: Murkwolf.
- Back row, left to right: Pebbles.

Key decisions: Brambleback starts behind Krug on the left edge, Elder Dragon (range 2, three items) fights beside it, Murkwolf leaps from the edge of the third row, and Gnar rushes from the middle.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Vanguard Alune (`da-18-alune`)

Carry Alune; main tank Sentinel; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Fiddlesticks, Sentinel, Taric, Lillia, Rakan.
- Second row, left to right: Diana, Morgana.
- Third row, left to right: empty.
- Back row, left to right: Alune, Ivern.

Key decisions: Five tanks form a wide front. Ivern stands beside Alune only for the adjacency bonus (a position effect), not as a guard; with the sturdy-cover rule gone (owner, 2026-11-16) the spot is the same and the reason changed.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Master Yi (`da-18-masteryi-ad`)

Carry Master Yi; main tank Vi; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Yorick, Vi, Sett, Krug.
- Second row, left to right: Master Yi.
- Third row, left to right: empty.
- Back row, left to right: Kog'Maw, Nidalee.

Key decisions: Master Yi starts behind Vi on the left edge. Nidalee holds Guinsoo's Rageblade and Rabadon's Deathcap, so it plays its ability power build: ranged (javelins), so it joins Kog'Maw (3-star, three items) in the back-left corner instead of the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** The build decides the spot: with ability power items Nidalee works from range. (Earlier question about Nidalee's range is settled by its build profile; see "Build profiles" above.)

### Invoker Ahri (`da-18-ahri`)

Carry Ahri; main tank Sentinel; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Krug, Sentinel, Taric, Sett.
- Second row, left to right: Morgana.
- Third row, left to right: empty.
- Back row, left to right: Ahri, Karma, Pebbles.

Key decisions: Four tanks hold the front; Ahri sits alone in the corner, Karma spreads to the middle and Pebbles takes the far corner. Morgana (range 2) fights from the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Draven (`da-draven18`)

Carry Draven; main tank Maokai; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Alistar, Maokai, Taric, Amumu.
- Second row, left to right: Kennen, Gnar.
- Third row, left to right: empty.
- Back row, left to right: Draven, Ezreal, Ivern.

Key decisions: Draven and Ezreal share the back-left corner behind the same tanks; Ivern takes the far corner. This matches the shape most competitive examples use.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom Master Yi (`da-18-masteryi-ad-2`)

Carry Master Yi; main tank Vi; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Yorick, Vi, Krug, Sett.
- Second row, left to right: Master Yi.
- Third row, left to right: Rengar.
- Back row, left to right: Nidalee.

Key decisions: Master Yi behind Vi; Rengar leaps from the left edge of the third row. Nidalee (Guinsoo's Rageblade, Spear of Shojin, Rabadon's Deathcap: ability power build, ranged) takes the back-left corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** As on Adaptor Master Yi, the ability power build puts Nidalee in the back.

### Riftbeast Draven (`da-draven18-2`)

Carry Draven; main tank Maokai; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Amumu, Maokai, Sentinel, Taric.
- Second row, left to right: Elder Dragon, Kennen.
- Third row, left to right: empty.
- Back row, left to right: Draven, Ivern.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Ivern stands beside Draven as a second damage dealer (it holds two damage items). Competitive examples tend to put a support whose help reaches anywhere in the far corner; a strong player might swap it out there and leave Draven alone.

### Elderwood Mama Beak (`da-crimsonraptor18`)

Carry Mama Beak; main tank Hecarim; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Alistar, Hecarim, Krug, Sentinel.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Mama Beak, Xayah, Zyra.

Key decisions: Four tanks; Mama Beak alone in the corner, Xayah spread, Zyra in the far corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom and Brawler Ahri (`da-18-ahri-2`)

Carry Ahri; main tank Sett; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Fiddlesticks, Sett, Lillia, Taric, Rakan, Yorick.
- Second row, left to right: Gnar.
- Third row, left to right: empty.
- Back row, left to right: Ahri, Zyra.

Key decisions: Six tanks form one wall; Zyra (three items) stands beside Ahri.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Karma (`da-karma18`)

Carry Karma; main tank Sejuani; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sejuani, Leona, Yorick.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Karma, Yunara, Kayle, LeBlanc, Azir.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Three tanks hold the front while five units share the back row. The back is spread (no clump), but a board this back-heavy depends on the three tanks lasting; some players would swap a flex unit for a fourth front-line body.

### Elderwood Aphelios (`da-18-aphelios`)

Carry Aphelios; main tank Hecarim; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Hecarim, Lillia, Alistar.
- Second row, left to right: Diana, Gnar.
- Third row, left to right: empty.
- Back row, left to right: Aphelios, Ezreal, Xayah.

Key decisions: Ezreal stands beside Aphelios as a second damage dealer, Diana (Lunar) fights in the second row where her bonus reaches the line, and Xayah takes the far corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Invoker Teemo (`da-18-teemo`)

Carry Teemo; main tank Alistar; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Kobuko, Alistar, Sentinel, Hecarim.
- Second row, left to right: Morgana.
- Third row, left to right: empty.
- Back row, left to right: Teemo, LeBlanc, Veigar.

Key decisions: LeBlanc beside Teemo; Veigar far corner; Morgana fights from the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Sivir (`da-18-sivir`)

Carry Sivir; main tank Amumu; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Shen, Amumu, Lillia, Sentinel, Rakan.
- Second row, left to right: Nidalee.
- Third row, left to right: empty.
- Back row, left to right: Sivir, Kog'Maw.

Key decisions: Five tanks; Sivir alone in the corner behind them; Kog'Maw in the far corner. Nidalee holds Sterak's Gage, Bloodthirster and Edge of Night, so it plays its attack damage build: a melee cougar assassin, fighting from the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** The attack damage build's line says melee, so the second row is right for this board.

### Sprykin Azir (`da-18-azir`)

Carry Azir; main tank Rammus; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rammus, Fiddlesticks.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Teemo, Azir, Veigar, Zyra, Soraka.

Key decisions: Two front-line units; Azir one hex in from the left corner with Teemo in the corner, Soraka in the far corner. Before the sturdy-cover rule was removed, Azir took the corner with a damage dealer beside it (the old "useful neighbor" bonus); without that bonus, the corner layout's back row packs Zyra between two units, so one hex in scores higher.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Thin front (only Rammus and Fiddlesticks can hold it), from the lineup. Azir one hex in with Teemo in the corner is defensible (fewer clumped units) but many players would keep the carry in the corner.

### Vanguard Elise (`da-18-elise`)

Carry Elise; main tank Sentinel; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sentinel, Hecarim, Diana.
- Second row, left to right: Elise, Morgana.
- Third row, left to right: Alune.
- Back row, left to right: Cassiopeia.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Elise is a tank holding damage items, so the engine treats it as a melee carry in the second row; Cassiopeia (3-star, three damage items) stands alone in the back corner behind the melee group. A strong player might call Cassiopeia the real carry and protect it.

### Spellweaver Veigar (`da-18-veigar`)

Carry Veigar; main tank Ornn; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Fiddlesticks, Ornn, Alistar, Rek'Sai.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Veigar, LeBlanc, Cassiopeia.

Key decisions: LeBlanc beside Veigar; Cassiopeia far corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Aphelios (`da-18-aphelios-2`)

Carry Aphelios; main tank Amumu; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Amumu, Sentinel, Vi.
- Second row, left to right: Nidalee, Diana.
- Third row, left to right: empty.
- Back row, left to right: Aphelios, Kog'Maw, Varus.

Key decisions: Kog'Maw (no items) stands beside Aphelios only because Aphelios' Lunar bonus needs a neighbor to help (a position effect). Nidalee holds Spear of Shojin, Sterak's Gage and Infinity Edge (attack damage build: melee assassin) and fights from the second row on the carry side; Diana beside it.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** The attack damage build makes Nidalee melee, so the second row fits.

### Juggernaut and Primal Zyra (`da-18-zyra`)

Carry Zyra; main tank Amumu; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Scuttlecrab, Amumu, Maokai, Vi, Rakan, Yorick.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Zyra, Nidalee, Ivern.

Key decisions: Six tanks hold the front. Nidalee (Guinsoo's Rageblade, Archangel's Staff, Void Staff: ability power build, ranged) stands beside Zyra as a second damage dealer; Ivern (damage items) next to it.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Three damage dealers side by side in the back row: one blast can reach all three, and many players would put Ivern in the far corner. Nidalee in the back is right for its ability power build.

### Summoner Malphite (`da-18-malphite`)

Carry Zyra; main tank Malphite; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Yorick, Malphite, Amumu, Fiddlesticks.
- Second row, left to right: Kennen.
- Third row, left to right: empty.
- Back row, left to right: Zyra, Soraka, Azir.

Key decisions: Malphite holds tank items, so Zyra is the carry; Soraka (two damage items) stands beside it; Azir takes the far corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Akali (`da-18-akali-ad`)

Carry Akali; main tank Ornn; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Leona, Sejuani.
- Second row, left to right: Akali, Camille.
- Third row, left to right: empty.
- Back row, left to right: Varus, Kayle.

Key decisions: Akali starts behind Ornn on the left edge with Camille beside it; Varus (3-star, three items) holds the back corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Riftbeast Sivir (`da-18-sivir-2`)

Carry Sivir; main tank Malphite; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rek'Sai, Malphite, Sentinel, Krug.
- Second row, left to right: Nidalee.
- Third row, left to right: empty.
- Back row, left to right: Sivir, Cinderling, Kog'Maw.

Key decisions: Four tanks; Sivir alone in the corner. Nidalee holds Infinity Edge, Sterak's Gage and Spear of Shojin (attack damage build: melee assassin) and fights from the second row on the carry side.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); Nidalee's spot comes from its build.

**Accept.** The attack damage build makes Nidalee melee, so the second row fits.

### Juggernaut Ashe (`da-18-ashe`)

Carry Ashe; main tank Amumu; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Vi, Amumu, Taric, Maokai, Rakan.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Ashe, Sivir, Ivern.

Key decisions: Five tanks; Sivir beside Ashe; Ivern far corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Executioner Ezreal (`da-18-ezreal`)

Carry Ezreal; main tank Sett; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Sett, Fiddlesticks, Alistar.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Ezreal, Ahri, Yunara, Soraka.

Key decisions: Ahri beside Ezreal; Yunara and Soraka spread along the back.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae and Sprykin Tristana (`da-18-tristana`)

Carry Tristana; main tank Rammus; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Kobuko, Rammus, Vi, Lillia, Rakan.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Tristana, Sivir.

Key decisions: Five tanks; Sivir beside Tristana.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar and Elderwood Kayle (`da-18-kayle`)

Carry Kayle; main tank Ornn; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rakan, Ornn, Sejuani, Leona, Hecarim.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Kayle, Xayah.

Key decisions: Five tanks; Xayah beside Kayle.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Defender Cassiopeia (`da-18-cassiopeia`)

Carry Cassiopeia; main tank Rammus; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Rammus, Fiddlesticks, Lillia, Shen, Leona.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Cassiopeia.

Key decisions: Six tanks in one wall, Cassiopeia alone in the corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Juggernaut Caitlyn (`da-18-caitlyn`)

Carry Caitlyn; main tank Scuttlecrab; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rakan, Scuttlecrab, Sejuani, Vi.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Caitlyn, Sivir, Tristana.

Key decisions: Sivir beside Caitlyn, Tristana far corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae Xayah (`da-18-xayah`)

Carry Xayah; main tank Rakan; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Leona, Rakan, Sejuani, Lillia.
- Second row, left to right: Diana.
- Third row, left to right: empty.
- Back row, left to right: Xayah, Kayle, Tristana.

Key decisions: Kayle beside Xayah, Tristana far corner, Diana (Lunar) in the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Solar and Inferno Kayle (`da-18-kayle-2`)

Carry Kayle; main tank Sejuani; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Amumu, Sejuani, Shen, Leona.
- Second row, left to right: Diana.
- Third row, left to right: Aphelios.
- Back row, left to right: Kayle, Varus.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Aphelios (Lunar, one item) stands in the third row next to Kayle so its Lunar bonus reaches Kayle and Varus. Real benefit, but the third row in front of the carry is an odd spot for a marksman; some would put it in the back row instead.

### Blackthorn Warwick (`da-18-warwick`)

Carry Warwick; main tank Malphite; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Malphite, Krug, Rek'Sai.
- Second row, left to right: Warwick, Brambleback, Akali.
- Third row, left to right: Murkwolf.
- Back row, left to right: Azir.

Key decisions: Warwick starts behind Malphite on the left edge; Murkwolf (three items) leaps from the edge of the third row; Brambleback and Akali fight from the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom Ashe (`da-18-ashe-2`)

Carry Ashe; main tank Sett; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sett, Amumu, Yorick.
- Second row, left to right: Elder Dragon, Kennen, Gnar.
- Third row, left to right: empty.
- Back row, left to right: Ashe, Cinderling.

Key decisions: Three tanks; Elder Dragon (range 2, three items) fights from the second row on the carry side; Kennen and Gnar rush from the middle; Cinderling far corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Vanguard Aphelios (`da-18-aphelios-3`)

Carry Aphelios; main tank Sentinel; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sentinel, Taric, Hecarim.
- Second row, left to right: Diana, Brambleback.
- Third row, left to right: empty.
- Back row, left to right: Aphelios, Zyra, Mama Beak.

Key decisions: Zyra stands beside Aphelios so the Lunar bonus helps someone (a position effect); Mama Beak takes the far corner. Before, Mama Beak stood there as a sturdy cover; that rule is gone (owner, 2026-11-16). Brambleback and Diana fight from the second row.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Invoker Morgana (`da-18-morgana`)

Carry Morgana; main tank Sentinel; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sentinel, Taric, Hecarim.
- Second row, left to right: Morgana, Brambleback, Diana.
- Third row, left to right: Alune.
- Back row, left to right: Pebbles, Kog'Maw.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Morgana, the range-2 carry, starts in the second row behind Sentinel. Alune stands in the third row so its Lunar bonus reaches the melee group; Pebbles and Kog'Maw spread across the back with no one to protect them. Sound by the rules, but a strong player might want Alune in the back row.

### Elderwood Ezreal (`da-18-ezreal-2`)

Carry Ezreal; main tank Hecarim; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Hecarim, Fiddlesticks, Alistar.
- Second row, left to right: Kennen.
- Third row, left to right: empty.
- Back row, left to right: Ezreal, LeBlanc, Soraka, Xayah.

Key decisions: Ezreal alone in the corner; LeBlanc, Soraka and Xayah spread across the back.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Vanguard Morgana (`da-18-morgana-2`)

Carry Morgana; main tank Sentinel; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sentinel, Taric, Elise.
- Second row, left to right: Morgana, Diana, Elder Dragon.
- Third row, left to right: Alune.
- Back row, left to right: Cassiopeia.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Same shape as Invoker Morgana: Alune in the third row for its Lunar bonus, and Cassiopeia alone in the back corner. Acceptable, but some players would keep Alune at the back.

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`)

Carry Ahri; main tank Sett; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sett, Vi, Yorick.
- Second row, left to right: Gnar.
- Third row, left to right: empty.
- Back row, left to right: Ahri, Ashe, Karma, Sivir, Zyra.

Key decisions: Ashe beside Ahri; Karma, Sivir and Zyra spread across the back.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Juggernaut and Hunter Zyra (`da-18-zyra-2`)

Carry Zyra; main tank Maokai; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Scuttlecrab, Maokai, Amumu, Vi, Sejuani, Yorick.
- Second row, left to right: empty.
- Third row, left to right: empty.
- Back row, left to right: Zyra, Ashe, Sivir.

Key decisions: Six tanks in one wall; Ashe and Sivir spread across the back.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Sprykin Veigar (`da-18-veigar-2`)

Carry Veigar; main tank Rek'Sai; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rammus, Rek'Sai, Kobuko, Sett, Fiddlesticks.
- Second row, left to right: Gnar.
- Third row, left to right: empty.
- Back row, left to right: Veigar, Teemo.

Key decisions: Five tanks; Teemo far corner.

Composition-specific or generic: mostly the generic shape (wide front, ranged carry in the corner); nothing in this lineup asks for more.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae and Defender Tristana (`da-18-tristana-2`)

Carry Tristana; main tank Rammus; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Rakan, Rammus, Lillia, Vi.
- Second row, left to right: Rengar.
- Third row, left to right: empty.
- Back row, left to right: Tristana, Sivir.

Key decisions: Rengar leaps from the left edge of the second row; Sivir far corner.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Aphelios (`da-18-aphelios-4`)

Carry Aphelios; main tank Maokai; level 9. `checkLayout`: ok; review flags: none.

- Front row, left to right: Sejuani, Maokai, Taric, Fiddlesticks, Leona.
- Second row, left to right: Diana.
- Third row, left to right: empty.
- Back row, left to right: Aphelios, Kayle, Alune.

Key decisions: Kayle stands beside Aphelios for the Lunar bonus (a position effect, no longer labeled as cover); Alune beside Kayle.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Aphelios, Kayle and Alune stand side by side in the back row: Lunar bonuses reach Kayle from both sides, but one blast can hit all three. A strong player might spread them and give up some of the bonus.

### Elderwood Hecarim (`da-18-hecarim`)

Carry none; main tank Hecarim; level 8. `checkLayout`: ok; review flags: none.

- Front row, left to right: Ornn, Hecarim, Fiddlesticks, Alistar.
- Second row, left to right: Diana.
- Third row, left to right: empty.
- Back row, left to right: Ezreal, LeBlanc, Soraka.

Key decisions: No carry: Hecarim holds tank items as the main tank. The back line spreads out.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Kha'Zix (`da-18-khazix`)

Carry Kha'Zix; main tank Hecarim; level 7. `checkLayout`: ok; review flags: none.

- Front row, left to right: Hecarim, Diana.
- Second row, left to right: Kha'Zix.
- Third row, left to right: Rengar.
- Back row, left to right: Aphelios, LeBlanc, Ezreal.

Composition-specific or generic: composition-specific (the decisions above come from this lineup's ranges, items, abilities or traits).

**Question.** Only Hecarim and Diana hold the front. Both leapers start on the left edge (Kha'Zix in the second row, Rengar in the third), so their jumps start from the flank, but the second row takes hits early. That comes from the lineup.
