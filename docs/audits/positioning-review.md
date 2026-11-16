# Positioning review: every board as our rules place it

Written 2026-11-16 after the positioning rules were written out in `docs/rules/positioning.md` and `lib/boards/positioning.ts` was reworked to follow them. Each board below is the layout the /boards page shows (carry side left, the default). Rule numbers (R1 to R11) are the rules in `docs/rules/positioning.md`. "Left to right" is as the player sees their own board, enemy ahead. Every layout passes `checkLayout`.

The verdict asks one question: would a strong player accept this as a starting position before scouting? Flagged boards are sound by the rules but have something a strong player might change; the reason is given.

## Summary

- 42 boards, 0 failing `checkLayout`.
- Flagged: 6 (`da-karma18`, `da-18-sivir`, `da-18-azir`, `da-18-aphelios-3`, `da-18-ahri-3`, `da-18-khazix`). A board is flagged when its front row has at most two units while five or more stand in the back rows, when one unit holds the front alone, or when the carry's neighbor is a melee non-tank with no adjacency reason to stand there.
- Judgment call on 17 boards: a tank stands beside the carry in the back row as its neighbor (R4: a carry alone in a corner has nothing to slow a unit that jumps onto it). Strong players often keep that tank in front against boards with no divers; the lessons teach that adjustment, so the start keeps the cover.
- Accepted by design: a melee fighter whose trait rewards adjacent allies standing beside a ranged carry (R4 with R9), and a support whose help reaches anywhere, or the back-line unit holding the fewest damage items, taking the far back corner (R8, R10).
- Known limit: the earlier example steps (lessons, practice) keep the final board's spaces, so before the carry's neighbor arrives a carry can stand alone in its corner.
- What the rules cannot know: the opponent. The lessons teach moving the carry away from the side the enemy attacks and the main tank into its path; every layout here is a start, not an answer to a matchup.

## Boards

### Riftbeast Brambleback (`da-brambleback18`)

Carry Brambleback; main tank Krug; level 9.

- Front row, left to right: Krug (R5), Taric (R5), Sentinel (R5).
- Second row, left to right: Brambleback (R6, left edge), Murkwolf (R7), Elder Dragon (R2), Gnar (R2).
- Third row: empty.
- Back row, left to right: Pebbles (R2, left corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Vanguard Alune (`da-18-alune`)

Carry Alune; main tank Sentinel; level 9.

- Front row, left to right: Fiddlesticks (R5, left edge), Sentinel (R5), Taric (R5), Lillia (R5), Rakan (R5).
- Second row, left to right: Diana (R9).
- Third row: empty.
- Back row, left to right: Alune (R3, left corner), Morgana (R4), Ivern (R8, right corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Adaptor Master Yi (`da-18-masteryi-ad`)

Carry Master Yi; main tank Vi; level 7.

- Front row, left to right: Yorick (R5, left edge), Vi (R5), Sett (R5), Krug (R5).
- Second row, left to right: Master Yi (R6, left edge).
- Third row: empty.
- Back row, left to right: Kog'Maw (R2, left corner), Nidalee (R2).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Invoker Ahri (`da-18-ahri`)

Carry Ahri; main tank Sentinel; level 8.

- Front row, left to right: Krug (R5, left edge), Sentinel (R5), Taric (R5), Sett (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Ahri (R3, left corner), Morgana (R4), Karma (R10), Pebbles (R10, right corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Elderwood Draven (`da-draven18`)

Carry Draven; main tank Maokai; level 9.

- Front row, left to right: Maokai (R5), Amumu (R5), Alistar (R5).
- Second row, left to right: Kennen (R7), Gnar (R2).
- Third row: empty.
- Back row, left to right: Draven (R3, left corner), Taric (R4), Ezreal (R10), Ivern (R8, right corner).

**Accept.** A tank (Taric) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Blossom Master Yi (`da-18-masteryi-ad-2`)

Carry Master Yi; main tank Vi; level 7.

- Front row, left to right: Yorick (R5, left edge), Vi (R5), Sett (R5), Krug (R5).
- Second row, left to right: Master Yi (R6, left edge), Rengar (R7).
- Third row: empty.
- Back row, left to right: Nidalee (R2, left corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Riftbeast Draven (`da-draven18-2`)

Carry Draven; main tank Maokai; level 9.

- Front row, left to right: Amumu (R5, left edge), Maokai (R5), Sentinel (R5), Taric (R5).
- Second row, left to right: Kennen (R7).
- Third row: empty.
- Back row, left to right: Draven (R3, left corner), Elder Dragon (R4), Ivern (R8, right corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Elderwood Mama Beak (`da-crimsonraptor18`)

Carry Mama Beak; main tank Hecarim; level 7.

- Front row, left to right: Hecarim (R5), Sentinel (R5), Alistar (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Mama Beak (R3, left corner), Krug (R4), Xayah (R10), Zyra (R10, right corner).

**Accept.** A tank (Krug) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Blossom and Brawler Ahri (`da-18-ahri-2`)

Carry Ahri; main tank Sett; level 9.

- Front row, left to right: Rakan (R5, left edge), Sett (R5), Taric (R5), Fiddlesticks (R5), Yorick (R5).
- Second row, left to right: Gnar (R2).
- Third row: empty.
- Back row, left to right: Ahri (R3, left corner), Lillia (R4), Zyra (R10).

**Accept.** A tank (Lillia) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Solar Karma (`da-karma18`)

Carry Karma; main tank Sejuani; level 8.

- Front row, left to right: Sejuani (R5), Yorick (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Karma (R3, left corner), Leona (R4), Kayle (R10), LeBlanc (R10), Yunara (R10), Azir (R10, right corner).

**Flag.** Thin front: 2 unit(s) in the front row and 6 in the back rows. A strong player might keep every tank in front against boards without divers (the board's lineup has few tanks). A tank (Leona) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Elderwood Aphelios (`da-18-aphelios`)

Carry Aphelios; main tank Hecarim; level 9.

- Front row, left to right: Ornn (R5, left edge), Hecarim (R5), Lillia (R5), Alistar (R5).
- Second row, left to right: Gnar (R2).
- Third row: empty.
- Back row, left to right: Aphelios (R3, left corner), Diana (R4), Ezreal (R10), Xayah (R10, right corner).

**Accept.** Its neighbor is a melee fighter whose trait rewards adjacent allies, so beside the carry it both guards it and passes its bonus to it; a strong player would accept it, though some would want it up front.

### Invoker Teemo (`da-18-teemo`)

Carry Teemo; main tank Alistar; level 8.

- Front row, left to right: Kobuko (R5, left edge), Alistar (R5), Sentinel (R5), Hecarim (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Teemo (R3, left corner), Morgana (R4), LeBlanc (R10), Veigar (R10, right corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Adaptor Sivir (`da-18-sivir`)

Carry Sivir; main tank Amumu; level 8.

- Front row, left to right: Shen (R5, left edge), Amumu (R5), Lillia (R5), Sentinel (R5), Rakan (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Sivir (R3, left corner), Nidalee (R4), Kog'Maw (R10).

**Flag.** The carry's neighbor, Nidalee, is melee with no reason to stand there but cover, so it waits in the back row until enemies arrive. A strong player might move it forward.

### Sprykin Azir (`da-18-azir`)

Carry Azir; main tank Rammus; level 7.

- Front row, left to right: Rammus (R5), Fiddlesticks (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Azir (R3, left corner), Zyra (R4, not sturdy), Veigar (R10), Teemo (R10), Soraka (R10, right corner).

**Flag.** Thin front: 2 unit(s) in the front row and 5 in the back rows. A strong player might keep every tank in front against boards without divers (the board's lineup has few tanks). The carry's neighbor is not sturdy (no sturdier unit to spare), and the guided build says "a teammate".

### Vanguard Elise (`da-18-elise`)

Carry Elise; main tank Sentinel; level 7.

- Front row, left to right: Sentinel (R5), Hecarim (R5).
- Second row, left to right: Elise (R6, left edge), Diana (R9), Morgana (R2).
- Third row, left to right: Alune (R9, left edge).
- Back row, left to right: Cassiopeia (R2, left corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Spellweaver Veigar (`da-18-veigar`)

Carry Veigar; main tank Ornn; level 7.

- Front row, left to right: Ornn (R5), Alistar (R5), Rek'Sai (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Veigar (R3, left corner), Fiddlesticks (R4), LeBlanc (R10), Cassiopeia (R10, right corner).

**Accept.** A tank (Fiddlesticks) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Adaptor Aphelios (`da-18-aphelios-2`)

Carry Aphelios; main tank Amumu; level 8.

- Front row, left to right: Amumu (R5), Sentinel (R5), Vi (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Aphelios (R3, left corner), Diana (R4), Nidalee (R10), Kog'Maw (R10), Varus (R10, right corner).

**Accept.** Its neighbor is a melee fighter whose trait rewards adjacent allies, so beside the carry it both guards it and passes its bonus to it; a strong player would accept it, though some would want it up front.

### Juggernaut and Primal Zyra (`da-18-zyra`)

Carry Zyra; main tank Amumu; level 9.

- Front row, left to right: Rakan (R5, left edge), Amumu (R5), Vi (R5), Scuttlecrab (R5), Yorick (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Zyra (R3, left corner), Maokai (R4), Nidalee (R10), Ivern (R8, right corner).

**Accept.** A tank (Maokai) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Summoner Malphite (`da-18-malphite`)

Carry Zyra; main tank Malphite; level 8.

- Front row, left to right: Yorick (R5, left edge), Malphite (R5), Amumu (R5), Fiddlesticks (R5).
- Second row, left to right: Kennen (R7).
- Third row: empty.
- Back row, left to right: Zyra (R3, left corner), Soraka (R4), Azir (R10).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Solar Akali (`da-18-akali-ad`)

Carry Akali; main tank Ornn; level 7.

- Front row, left to right: Ornn (R5), Sejuani (R5), Leona (R5).
- Second row, left to right: Akali (R6, left edge), Camille (R2).
- Third row: empty.
- Back row, left to right: Varus (R2, left corner), Kayle (R2).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Riftbeast Sivir (`da-18-sivir-2`)

Carry Sivir; main tank Malphite; level 8.

- Front row, left to right: Malphite (R5), Krug (R5), Rek'Sai (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Sivir (R3, left corner), Sentinel (R4), Cinderling (R10), Nidalee (R10), Kog'Maw (R10, right corner).

**Accept.** A tank (Sentinel) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Juggernaut Ashe (`da-18-ashe`)

Carry Ashe; main tank Amumu; level 8.

- Front row, left to right: Rakan (R5, left edge), Amumu (R5), Maokai (R5), Vi (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Ashe (R3, left corner), Taric (R4), Sivir (R10), Ivern (R8, right corner).

**Accept.** A tank (Taric) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Executioner Ezreal (`da-18-ezreal`)

Carry Ezreal; main tank Sett; level 8.

- Front row, left to right: Sett (R5), Alistar (R5), Ornn (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Ezreal (R3, left corner), Fiddlesticks (R4), Yunara (R10), Ahri (R10), Soraka (R10, right corner).

**Accept.** A tank (Fiddlesticks) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Fae and Sprykin Tristana (`da-18-tristana`)

Carry Tristana; main tank Rammus; level 7.

- Front row, left to right: Kobuko (R5, left edge), Rammus (R5), Lillia (R5), Vi (R5), Rakan (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Tristana (R3, left corner), Sivir (R4).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Solar and Elderwood Kayle (`da-18-kayle`)

Carry Kayle; main tank Ornn; level 7.

- Front row, left to right: Rakan (R5, left edge), Ornn (R5), Sejuani (R5), Leona (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Kayle (R3, left corner), Hecarim (R4), Xayah (R10).

**Accept.** A tank (Hecarim) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Defender Cassiopeia (`da-18-cassiopeia`)

Carry Cassiopeia; main tank Rammus; level 7.

- Front row, left to right: Leona (R5, left edge), Rammus (R5), Lillia (R5), Shen (R5), Ornn (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Cassiopeia (R3, left corner), Fiddlesticks (R4).

**Accept.** A tank (Fiddlesticks) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Juggernaut Caitlyn (`da-18-caitlyn`)

Carry Caitlyn; main tank Scuttlecrab; level 7.

- Front row, left to right: Scuttlecrab (R5), Sejuani (R5), Rakan (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Caitlyn (R3, left corner), Vi (R4), Sivir (R10), Tristana (R10, right corner).

**Accept.** A tank (Vi) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Fae Xayah (`da-18-xayah`)

Carry Xayah; main tank Rakan; level 8.

- Front row, left to right: Leona (R5, left edge), Rakan (R5), Lillia (R5), Sejuani (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Xayah (R3, left corner), Diana (R4), Kayle (R10), Tristana (R10, right corner).

**Accept.** Its neighbor is a melee fighter whose trait rewards adjacent allies, so beside the carry it both guards it and passes its bonus to it; a strong player would accept it, though some would want it up front.

### Solar and Inferno Kayle (`da-18-kayle-2`)

Carry Kayle; main tank Sejuani; level 8.

- Front row, left to right: Leona (R5, left edge), Sejuani (R5), Amumu (R5), Shen (R5).
- Second row: empty.
- Third row, left to right: Aphelios (R9, left edge).
- Back row, left to right: Kayle (R3, left corner), Diana (R4), Varus (R10).

**Accept.** Its neighbor is a melee fighter whose trait rewards adjacent allies, so beside the carry it both guards it and passes its bonus to it; a strong player would accept it, though some would want it up front.

### Blackthorn Warwick (`da-18-warwick`)

Carry Warwick; main tank Malphite; level 8.

- Front row, left to right: Malphite (R5), Krug (R5), Rek'Sai (R5).
- Second row, left to right: Warwick (R6, left edge), Murkwolf (R7), Brambleback (R2), Akali (R2).
- Third row: empty.
- Back row, left to right: Azir (R2, left corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Blossom Ashe (`da-18-ashe-2`)

Carry Ashe; main tank Sett; level 9.

- Front row, left to right: Sett (R5), Amumu (R5), Yorick (R5).
- Second row, left to right: Kennen (R7), Gnar (R2).
- Third row: empty.
- Back row, left to right: Ashe (R3, left corner), Elder Dragon (R4), Cinderling (R10).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Vanguard Aphelios (`da-18-aphelios-3`)

Carry Aphelios; main tank Sentinel; level 8.

- Front row, left to right: Sentinel (R5), Taric (R5), Hecarim (R5).
- Second row, left to right: Diana (R9).
- Third row: empty.
- Back row, left to right: Aphelios (R3, left corner), Brambleback (R4), Mama Beak (R10), Zyra (R10, right corner).

**Flag.** The carry's neighbor, Brambleback, is melee with no reason to stand there but cover, so it waits in the back row until enemies arrive. A strong player might move it forward.

### Invoker Morgana (`da-18-morgana`)

Carry Morgana; main tank Sentinel; level 9.

- Front row, left to right: Sentinel (R5), Taric (R5), Hecarim (R5).
- Second row, left to right: Morgana (R6, left edge), Diana (R9), Brambleback (R2).
- Third row, left to right: Alune (R9, left edge).
- Back row, left to right: Pebbles (R2, left corner), Kog'Maw (R2).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Elderwood Ezreal (`da-18-ezreal-2`)

Carry Ezreal; main tank Hecarim; level 9.

- Front row, left to right: Hecarim (R5), Alistar (R5), Ornn (R5).
- Second row, left to right: Kennen (R7).
- Third row: empty.
- Back row, left to right: Ezreal (R3, left corner), Fiddlesticks (R4), LeBlanc (R10), Soraka (R10), Xayah (R10, right corner).

**Accept.** A tank (Fiddlesticks) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Vanguard Morgana (`da-18-morgana-2`)

Carry Morgana; main tank Sentinel; level 9.

- Front row, left to right: Sentinel (R5), Taric (R5), Elise (R5).
- Second row, left to right: Morgana (R6, left edge), Diana (R9), Elder Dragon (R2).
- Third row, left to right: Alune (R9, left edge).
- Back row, left to right: Cassiopeia (R2, left corner).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`)

Carry Ahri; main tank Sett; level 9.

- Front row, left to right: Sett (R5), Yorick (R5).
- Second row, left to right: Gnar (R2).
- Third row: empty.
- Back row, left to right: Ahri (R3, left corner), Vi (R4), Karma (R10), Sivir (R10), Ashe (R10), Zyra (R10, right corner).

**Flag.** Thin front: 2 unit(s) in the front row and 6 in the back rows. A strong player might keep every tank in front against boards without divers (the board's lineup has few tanks). A tank (Vi) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Juggernaut and Hunter Zyra (`da-18-zyra-2`)

Carry Zyra; main tank Maokai; level 9.

- Front row, left to right: Sejuani (R5, left edge), Maokai (R5), Vi (R5), Scuttlecrab (R5), Yorick (R5).
- Second row: empty.
- Third row: empty.
- Back row, left to right: Zyra (R3, left corner), Amumu (R4), Ashe (R10), Sivir (R10, right corner).

**Accept.** A tank (Amumu) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Sprykin Veigar (`da-18-veigar-2`)

Carry Veigar; main tank Rek'Sai; level 8.

- Front row, left to right: Kobuko (R5, left edge), Rek'Sai (R5), Rammus (R5), Fiddlesticks (R5).
- Second row, left to right: Gnar (R2).
- Third row: empty.
- Back row, left to right: Veigar (R3, left corner), Sett (R4), Teemo (R10).

**Accept.** A tank (Sett) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Fae and Defender Tristana (`da-18-tristana-2`)

Carry Tristana; main tank Rammus; level 7.

- Front row, left to right: Rammus (R5), Vi (R5), Rakan (R5).
- Second row, left to right: Rengar (R7, left edge).
- Third row: empty.
- Back row, left to right: Tristana (R3, left corner), Lillia (R4), Sivir (R10).

**Accept.** A tank (Lillia) stands beside the carry in the back row (R4). Against a board with no divers, a strong player might move it back to the front.

### Solar Aphelios (`da-18-aphelios-4`)

Carry Aphelios; main tank Maokai; level 9.

- Front row, left to right: Sejuani (R5, left edge), Maokai (R5), Taric (R5), Fiddlesticks (R5), Leona (R5).
- Second row: empty.
- Third row, left to right: Alune (R9, left edge).
- Back row, left to right: Aphelios (R3, left corner), Diana (R4), Kayle (R10).

**Accept.** Its neighbor is a melee fighter whose trait rewards adjacent allies, so beside the carry it both guards it and passes its bonus to it; a strong player would accept it, though some would want it up front.

### Elderwood Hecarim (`da-18-hecarim`)

Carry none; main tank Hecarim; level 8.

- Front row, left to right: Ornn (R5, left edge), Hecarim (R5), Fiddlesticks (R5), Alistar (R5).
- Second row, left to right: Diana (R9).
- Third row: empty.
- Back row, left to right: Ezreal (R2, left corner), LeBlanc (R2), Soraka (R2).

**Accept.** Every unit stands where its job and the carry's safety put it.

### Elderwood Kha'Zix (`da-18-khazix`)

Carry Kha'Zix; main tank Hecarim; level 7.

- Front row, left to right: Hecarim (R5).
- Second row, left to right: Kha'Zix (R7, left edge), Diana (R9), Rengar (R7).
- Third row, left to right: Aphelios (R9, left edge).
- Back row, left to right: LeBlanc (R2, left corner), Ezreal (R2).

**Flag.** Only one unit holds the front row, so the second row takes hits early. That comes from the lineup, not the placement.

