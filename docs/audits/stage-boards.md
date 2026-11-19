# Stage boards audit

The Boards panel's Early / Mid / Late boards (`lib/boards/stage-boards.ts`, 2026-11-18), every board in words, reviewed by eye for anything a strong player would not accept. The list below the marker is generated from the current data; this review is written by hand and kept when the list is regenerated.

## How each stage is chosen

- **Early**: the guide's early board (`ExampleBoard.early`), the unit the card says holds items early holding them, each unit with at most its first two finished items (`EARLY_FINISHED_MAX`). Shown at the level the card reaches by the end of stage 2 (level 5 on every board today). No Early tab when the plan names no opener.
- **Mid**: neither saved step fits the spec. `ExampleBoard.mid` (level 6 at the round after reaching 6) repeats the opener on every fast board, because their Stage 3 cards only level up; `transition` is level 8 on fast boards and equals the finished board on 13 boards. Mid is the same stage walk (`boardAt`) read at level 7 in the stage that holds level 7 with the most units (what `stepAt(7)` reads), or, on a reroll board, at its roll level in the stage it rolls for the carry, with units it rolls 3-stars for shown 2-star. The early holder stays (taking the last new unit's place) while the carry has not arrived. A fast board's Mid that the walk cannot fill shows the level its units fill. No Mid tab when it is the finished board.
- **Late**: the finished board on its own layout. Every tab draws stars and held items.

## Review, 2026-11-18 (revised after the lead's review the same day)

Checks that pass on every board: units fit the level (two-space units count 2), Early stands at the card's level for the end of stage 2, early units are the card's opener, the card's early holder holds the items, nobody holds more than two finished items at stage 2, mid units are opener or finished-board units, Mid was read at a level the card holds in that stage, the carry holds items once it is on the mid board and the card's early holder keeps them until then, every stage passes `checkLayout`, sentences have no round numbers and at most 20 words.

What a strong player might question:

1. **Six boards have no opener.** `da-18-ezreal-2`, `da-18-morgana-2`, `da-18-zyra-2`, `da-18-tristana-2`, `da-18-aphelios-4`, `da-18-hecarim`: their saved guide has no early board and their card's Stages 1-2 only levels. They get no Early tab (Mid and Late, Late open first). Opener data in `board-notes.json` (owner's call) would fix it.
2. **Early is level 5 with four units.** The cards say level 5 around 2-5, and the guides save four early units, so the early board has one open spot. A fifth unit would be invented.
3. **Early items are capped at two finished items.** Rengar (`da-draven18`), Varus (`da-18-aphelios`), Akali (`da-18-aphelios-2`), Elise (`da-18-elise`) and Warwick (`da-18-warwick`) were saved with three; the third is left off at stage 2 and comes back on Mid or Late. Mid holders keep what they were saved with (stage 3 to 4).
4. **Mid boards that the walk cannot fill show their own level.** `da-18-morgana-2` (Level 4), `da-18-ashe` and `da-18-aphelios-4` (Level 5), `da-draven18`, `da-draven18-2` and `da-brambleback18` (Level 6): the card adds nothing more before level 8, and Mid never adds units the plan does not name. Their line still says "early stage 4". Reroll boards keep their roll level even with one open spot (`da-18-elise`, `da-18-warwick`, `da-18-kayle-2`: Level 6 with five units; `da-18-veigar-2`: Level 5 with four), because the plan says to roll there.
5. **Stage 4 units join before level 8.** Fast-board cards say "Level to 8 around 4-2. Add ..."; Mid shows those additions at level 7 or lower ("early stage 4"), one level before the card's order of sentences suggests. The walk the lessons already use reads it the same way.
6. **`da-18-malphite`: the items Karma holds are Zyra's.** The card says Karma holds items until you find Malphite, so the mid sentence says that; but the saved items Karma holds (Spear of Shojin, Void Staff) end on Zyra, and the late sentence (from the layout) says Zyra carries. The card's holder line, not the stage boards, is what reads oddly.
7. **`da-18-tristana-2` shows Late only.** No opener, and its Mid equals Late (every unit saved at 1 star, all seven fit level 7), so the panel shows the finished board with its line and no tabs.
8. **Reroll boards at level 7 keep full items on Mid.** At the roll level the finished units are all there, so Mid is the finished board with the rolled units one star lower and every item built. Plausible for a 4-1 roll-down, but some players would show one item still in components.
9. **Some boards show no items at a stage.** Where the card names no early holder, nobody holds items before the carry arrives: the early board of `da-18-masteryi-ad`, `da-draven18-2`, `da-18-akali-ad`, `da-18-tristana`, `da-18-cassiopeia`, `da-18-caitlyn`, `da-18-ashe-2`, `da-18-ahri-3` and `da-18-khazix`, and the mid board of `da-draven18-2`, `da-18-zyra-2` and `da-18-aphelios-4`. A strong player would have components on someone by then; the saved guides do not say who.

<!-- Generated by npm run audit-stage-boards: everything below this line. -->

Set 18, 42 boards, from the current saved data. Carry side left; "left to right" as the player sees their own board, enemy ahead.

### Riftbeast Brambleback (`da-brambleback18`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Pebbles, Yorick, Scuttlecrab and Murkwolf while you save. Murkwolf holds the carry's items for now."
  - Front row, left to right: Scuttlecrab (main tank); Yorick.
  - Second row, left to right: Murkwolf (carry) holding Guinsoo's Rageblade, Edge of Night.
  - Back row, left to right: Pebbles.
  - Traits on: 3 Riftbeast, 2 Juggernaut.
- **Mid** (level 6, early stage 4; 6 units): "Add Krug and Sentinel for a stronger board. Murkwolf keeps the items until you find Brambleback."
  - Front row, left to right: [new] Krug 2-star (main tank) holding Warmog's Armor; [new] Sentinel; Scuttlecrab; Yorick.
  - Second row, left to right: Murkwolf (carry) holding Guinsoo's Rageblade, Edge of Night.
  - Back row, left to right: Pebbles.
  - Traits on: 5 Riftbeast, 2 Invoker, 2 Juggernaut.
- **Late** (level 9, around stage 5; 8 units): "The finished board: Brambleback carries up close, joining once the fight starts, protected by Krug." Sold since: 2.
  - Front row, left to right: Krug 3-star (main tank) holding Warmog's Armor, Spirit Visage, Gargoyle Stoneplate.
  - Third row, left to right: [new] Elder Dragon holding Infinity Edge, Last Whisper, Sterak's Gage; Murkwolf; [new] Taric; [new] Gnar; Sentinel.
  - Back row, left to right: [new] Brambleback (carry) holding Guinsoo's Rageblade, Edge of Night, Quicksilver; Pebbles.
  - Traits on: 7 Riftbeast, 1 Apex Predator, 1 Emerald Aspect, 2 Brawler, 2 Invoker, 2 Ravager, 2 Vanguard.

### Vanguard Alune (`da-18-alune`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Rakan, Yorick and Yunara while you save. Karma holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma (carry) holding Blue Buff, Jeweled Gauntlet; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Diana, Fiddlesticks, Lillia, Morgana and Sentinel for a stronger board. Karma keeps the items until you find Alune." Sold since: 2.
  - Front row, left to right: [new] Sentinel (main tank) holding Warmog's Armor; [new] Lillia; [new] Fiddlesticks; Rakan.
  - Second row, left to right: [new] Diana; [new] Morgana.
  - Back row, left to right: Karma (carry) holding Blue Buff, Jeweled Gauntlet.
  - Traits on: 3 Vanguard, 2 Defender, 2 Fae, 2 Invoker, 2 Spellweaver, 1 Flora Fatalis.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Alune carries from the back, protected by Sentinel and Rakan." Sold since: 1.
  - Front row, left to right: Sentinel (main tank) holding Warmog's Armor, Crownguard, Protector's Vow; [new] Taric; Lillia; Fiddlesticks; Rakan.
  - Second row, left to right: Diana; Morgana holding Void Staff, Morellonomicon.
  - Back row, left to right: [new] Alune (carry) holding Blue Buff, Archangel's Staff, Jeweled Gauntlet; [new] Ivern holding Spear of Shojin, Adaptive Helm.
  - Traits on: 1 Attuned, 1 Emerald Aspect, 1 Greenfather, 4 Vanguard, 2 Defender, 2 Fae, 2 Invoker, 2 Lunar, 2 Spellweaver, 1 Flora Fatalis.

### Adaptor Master Yi (`da-18-masteryi-ad`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Yorick, Gromp and Master Yi while you save."
  - Front row, left to right: Yorick (main tank); Master Yi.
  - Back row, left to right: Karma; Gromp.
  - Traits on: 3 Blossom, 2 Adaptor.
- **Mid** (level 7, around stage 4; 7 units): "Add Krug, Kog'Maw, Vi, Sett and Nidalee, then stay at level 7 and roll for your 3-stars." Sold since: 2.
  - Front row, left to right: [new] Vi 2-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Gargoyle Stoneplate; Yorick; [new] Krug; [new] Sett.
  - Second row, left to right: Master Yi 2-star (carry) holding Guinsoo's Rageblade, Edge of Night, Titan's Resolve.
  - Back row, left to right: [new] Kog'Maw 2-star holding Spear of Shojin, Red Buff, Giant Slayer; [new] Nidalee holding Guinsoo's Rageblade, Rabadon's Deathcap.
  - Traits on: 1 Caustic, 3 Adaptor, 3 Blossom, 2 Brawler, 2 Juggernaut, 2 Primal.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Master Yi carries up close, protected by Vi and Yorick."
  - Front row, left to right: Vi 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Gargoyle Stoneplate; Yorick; Krug; Sett.
  - Second row, left to right: Master Yi 3-star (carry) holding Guinsoo's Rageblade, Edge of Night, Titan's Resolve.
  - Back row, left to right: Kog'Maw 3-star holding Spear of Shojin, Red Buff, Giant Slayer; Nidalee holding Guinsoo's Rageblade, Rabadon's Deathcap.
  - Traits on: 1 Caustic, 3 Adaptor, 3 Blossom, 2 Brawler, 2 Juggernaut, 2 Primal.

### Invoker Ahri (`da-18-ahri`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Yorick, Karma and Yunara while you save. Karma holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma (carry) holding Jeweled Gauntlet, Spear of Shojin; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Pebbles, Krug and Sett for a stronger board. Karma keeps the items until you find Ahri."
  - Front row, left to right: [new] Sett (main tank); [new] Krug; Rakan; Yorick.
  - Back row, left to right: Karma (carry) holding Jeweled Gauntlet, Spear of Shojin; [new] Pebbles; Yunara.
  - Traits on: 4 Blossom, 2 Brawler, 2 Juggernaut.
- **Late** (level 8, around stage 5; 8 units): "The finished board: Ahri carries from the back, protected by Sentinel." Sold since: 3.
  - Front row, left to right: [new] Sentinel (main tank) holding Dragon's Claw, Bramble Vest, Warmog's Armor.
  - Third row, left to right: [new] Morgana holding Void Staff, Morellonomicon; [new] Taric; Sett; Krug.
  - Back row, left to right: [new] Ahri (carry) holding Jeweled Gauntlet, Striker's Flail, Spear of Shojin; Karma; Pebbles.
  - Traits on: 1 Emerald Aspect, 3 Invoker, 3 Blossom, 3 Riftbeast, 2 Brawler, 2 Spellweaver, 2 Vanguard.

### Elderwood Draven (`da-draven18`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Rek'Sai, Alistar, Warwick and Rengar while you save. Rengar holds the carry's items for now."
  - Front row, left to right: Alistar (main tank); Rek'Sai; Warwick.
  - Second row, left to right: Rengar (carry) holding Guinsoo's Rageblade, Last Whisper.
  - Traits on: 1 Rival, 2 Blackthorn, 2 Brawler.
- **Mid** (level 6, early stage 4; 6 units): "Add Amumu and Ezreal for a stronger board. Rengar keeps the items until you find Draven."
  - Front row, left to right: [new] Amumu (main tank); Alistar; Rek'Sai.
  - Second row, left to right: Rengar (carry) holding Guinsoo's Rageblade, Last Whisper, Warmog's Armor; Warwick.
  - Back row, left to right: [new] Ezreal.
  - Traits on: 1 Rival, 2 Blackthorn, 2 Brawler.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Draven carries from the back, protected by Maokai and Alistar." Sold since: 3.
  - Front row, left to right: [new] Maokai (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Bramble Vest; [new] Taric; Amumu; Alistar.
  - Second row, left to right: [new] Kennen holding Thief's Gloves; [new] Gnar holding Thief's Gloves.
  - Back row, left to right: [new] Draven (carry) holding Kraken's Fury, Guinsoo's Rageblade, Deathblade; Ezreal holding Spear of Shojin, Last Whisper, Deathblade; [new] Ivern.
  - Traits on: 1 Bounty Seeker, 1 Emerald Aspect, 1 Greenfather, 1 Old Growth, 3 Elderwood, 2 Brawler, 2 Executioner, 2 Inferno, 2 Juggernaut.

### Blossom Master Yi (`da-18-masteryi-ad-2`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Yorick, Gromp and Master Yi while you save. Master Yi is the carry and holds its items."
  - Front row, left to right: Yorick (main tank).
  - Second row, left to right: Master Yi (carry) holding Guinsoo's Rageblade.
  - Back row, left to right: Karma; Gromp.
  - Traits on: 3 Blossom, 2 Adaptor.
- **Mid** (level 7, around stage 4; 7 units): "Add Krug, Rengar, Vi, Sett and Nidalee, then stay at level 7 and roll for your 3-stars." Sold since: 2.
  - Front row, left to right: [new] Vi 2-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Evenshroud; Yorick; [new] Sett; [new] Krug 2-star.
  - Second row, left to right: Master Yi 2-star (carry) holding Edge of Night, Titan's Resolve, Guinsoo's Rageblade.
  - Third row, left to right: [new] Rengar 2-star holding Titan's Resolve, Edge of Night, Guinsoo's Rageblade.
  - Back row, left to right: [new] Nidalee holding Guinsoo's Rageblade, Spear of Shojin, Rabadon's Deathcap.
  - Traits on: 1 Rival, 3 Blossom, 2 Adaptor, 2 Brawler, 2 Juggernaut, 2 Primal.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Master Yi carries up close, joining once the fight starts, protected by Vi and Yorick."
  - Front row, left to right: Vi 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Evenshroud; Yorick; Sett; Krug 3-star.
  - Second row, left to right: Rengar 3-star holding Titan's Resolve, Edge of Night, Guinsoo's Rageblade.
  - Third row, left to right: Master Yi 3-star (carry) holding Edge of Night, Titan's Resolve, Guinsoo's Rageblade.
  - Back row, left to right: Nidalee holding Guinsoo's Rageblade, Spear of Shojin, Rabadon's Deathcap.
  - Traits on: 1 Rival, 3 Blossom, 2 Adaptor, 2 Brawler, 2 Juggernaut, 2 Primal.

### Riftbeast Draven (`da-draven18-2`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Cinderling, Pebbles, Yorick and Scuttlecrab while you save."
  - Front row, left to right: Scuttlecrab (main tank); Yorick.
  - Back row, left to right: Cinderling; Pebbles.
  - Traits on: 3 Riftbeast, 2 Juggernaut.
- **Mid** (level 6, early stage 4; 6 units): "Add Amumu and Sentinel for a stronger board."
  - Front row, left to right: [new] Amumu (main tank); [new] Sentinel; Scuttlecrab; Yorick.
  - Back row, left to right: Cinderling; Pebbles.
  - Traits on: 4 Riftbeast, 3 Juggernaut, 2 Invoker.
- **Late** (level 9, around stage 5; 8 units): "The finished board: Draven carries from the back, protected by Maokai and Amumu." Sold since: 4.
  - Front row, left to right: [new] Maokai (main tank) holding Warmog's Armor, Crownguard, Evenshroud; Sentinel holding Protector's Vow; [new] Taric; Amumu.
  - Second row, left to right: [new] Elder Dragon holding Infinity Edge, Deathblade, Striker's Flail; [new] Kennen holding Thief's Gloves.
  - Back row, left to right: [new] Draven (carry) holding Guinsoo's Rageblade, Last Whisper, Kraken's Fury; [new] Ivern holding Guinsoo's Rageblade, Spear of Shojin, Adaptive Helm.
  - Traits on: 1 Apex Predator, 1 Bounty Seeker, 1 Emerald Aspect, 1 Greenfather, 1 Old Growth, 3 Riftbeast, 2 Inferno, 2 Juggernaut, 2 Vanguard.

### Elderwood Mama Beak (`da-crimsonraptor18`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Ornn, Varus, Xayah and Shen while you save. Xayah holds the carry's items for now."
  - Front row, left to right: Shen (main tank); Ornn.
  - Back row, left to right: Xayah (carry) holding Guinsoo's Rageblade, Hextech Gunblade; Varus.
  - Traits on: 2 Defender, 2 Inferno, 2 Rapidfire.
- **Mid** (level 7, around stage 4; 7 units): "Add six units from the finished board, then stay at level 7 and roll for your 3-stars." Sold since: 3.
  - Front row, left to right: [new] Hecarim 2-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Protector's Vow; [new] Krug 2-star holding Sunfire Cape, Evenshroud; [new] Sentinel; [new] Alistar.
  - Back row, left to right: [new] Mama Beak 2-star (carry) holding Guinsoo's Rageblade, Hextech Gunblade, Titan's Resolve; Xayah; [new] Zyra.
  - Traits on: 1 Thornmaiden, 3 Elderwood, 3 Riftbeast, 2 Brawler, 2 Rapidfire, 2 Summoner, 2 Vanguard.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Mama Beak carries from the back, protected by Hecarim and Alistar."
  - Front row, left to right: Hecarim 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Protector's Vow; Krug 3-star holding Sunfire Cape, Evenshroud; Sentinel; Alistar.
  - Back row, left to right: Mama Beak 3-star (carry) holding Guinsoo's Rageblade, Hextech Gunblade, Titan's Resolve; Xayah; Zyra.
  - Traits on: 1 Thornmaiden, 3 Elderwood, 3 Riftbeast, 2 Brawler, 2 Rapidfire, 2 Summoner, 2 Vanguard.

### Blossom and Brawler Ahri (`da-18-ahri-2`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Yorick, Karma and Yunara while you save. Karma holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma (carry) holding Jeweled Gauntlet, Spear of Shojin; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Fiddlesticks, Lillia, Sett and Zyra for a stronger board. Karma keeps the items until you find Ahri." Sold since: 1.
  - Front row, left to right: [new] Sett (main tank) holding Warmog's Armor; [new] Lillia; [new] Fiddlesticks; Rakan; Yorick.
  - Back row, left to right: Karma (carry) holding Jeweled Gauntlet, Spear of Shojin; [new] Zyra.
  - Traits on: 1 Thornmaiden, 3 Blossom, 2 Defender, 2 Fae, 2 Juggernaut, 2 Spellweaver, 2 Summoner, 1 Flora Fatalis.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Ahri carries from the back, protected by Sett and Taric." Sold since: 1.
  - Front row, left to right: Sett (main tank) holding Warmog's Armor, Bramble Vest, Spirit Visage; Lillia holding Protector's Vow; [new] Taric; Fiddlesticks; Rakan; Yorick.
  - Second row, left to right: [new] Gnar holding Thief's Gloves.
  - Back row, left to right: Zyra holding Void Staff, Morellonomicon, Spear of Shojin; [new] Ahri (carry) holding Jeweled Gauntlet, Striker's Flail, Spear of Shojin.
  - Traits on: 1 Emerald Aspect, 1 Thornmaiden, 3 Blossom, 2 Brawler, 2 Defender, 2 Fae, 2 Juggernaut, 2 Spellweaver, 2 Summoner, 2 Vanguard, 1 Flora Fatalis.

### Solar Karma (`da-karma18`, Level 5 reroll (1-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Yorick, LeBlanc and Yunara while you save. Karma is the carry and holds its items."
  - Front row, left to right: Yorick (main tank) holding Gargoyle Stoneplate.
  - Back row, left to right: Karma (carry) holding Jeweled Gauntlet; LeBlanc; Yunara.
  - Traits on: 3 Blossom, 2 Spellweaver.
- **Mid** (level 5, around stage 3; 5 units): "Add Sejuani, then stay at level 5 and roll for 3-star Karma and Yorick."
  - Front row, left to right: [new] Sejuani 2-star (main tank) holding Gargoyle Stoneplate; Yorick 2-star.
  - Back row, left to right: Karma 2-star (carry) holding Blue Buff, Rabadon's Deathcap; LeBlanc; Yunara 2-star.
  - Traits on: 3 Blossom, 2 Juggernaut, 2 Spellweaver.
- **Late** (level 8, around stage 5; 8 units): "The finished board: Karma carries from the back, protected by Sejuani."
  - Front row, left to right: Sejuani 3-star (main tank) holding Gargoyle Stoneplate, Warmog's Armor, Gargoyle Stoneplate.
  - Third row, left to right: Yorick 3-star; [new] Leona 3-star.
  - Back row, left to right: Karma 3-star (carry) holding Blue Buff, Rabadon's Deathcap, Jeweled Gauntlet; Yunara 3-star holding Deathblade, Spear of Shojin, Last Whisper; [new] Kayle; LeBlanc holding Void Staff, Morellonomicon; [new] Azir.
  - Traits on: 3 Solar, 3 Blossom, 2 Executioner, 2 Juggernaut, 2 Spellweaver, 2 Summoner.

### Elderwood Aphelios (`da-18-aphelios`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Ornn, Xayah, Varus and Shen while you save. Varus holds the carry's items for now."
  - Front row, left to right: Shen (main tank); Ornn.
  - Back row, left to right: Varus (carry) holding Elderwood Emblem, Spear of Shojin; Xayah.
  - Traits on: 3 Elderwood, 2 Defender, 2 Inferno, 2 Rapidfire.
- **Mid** (level 7, early stage 4; 7 units): "Add Alistar, Diana, Hecarim and Ezreal for a stronger board. Varus keeps the items until you find Aphelios." Sold since: 1.
  - Front row, left to right: [new] Hecarim (main tank) holding Crownguard; [new] Alistar; Ornn.
  - Second row, left to right: [new] Diana.
  - Back row, left to right: Varus (carry) holding Elderwood Emblem, Spear of Shojin, Last Whisper; Xayah; [new] Ezreal.
  - Traits on: 6 Elderwood, 2 Rapidfire, 2 Vanguard.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Aphelios carries from the back, protected by Hecarim and Ornn." Sold since: 1.
  - Front row, left to right: Hecarim (main tank) holding Crownguard, Warmog's Armor, Evenshroud; [new] Lillia holding Protector's Vow; Alistar; Ornn.
  - Second row, left to right: Diana; [new] Gnar holding Thief's Gloves.
  - Back row, left to right: [new] Aphelios (carry) holding Elderwood Emblem, Guinsoo's Rageblade, Kraken's Fury; Ezreal holding Spear of Shojin, Red Buff, Last Whisper; Xayah.
  - Traits on: 7 Elderwood, 2 Brawler, 2 Defender, 2 Fae, 2 Lunar, 2 Rapidfire, 2 Vanguard.

### Invoker Teemo (`da-18-teemo`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Rek'Sai, Veigar and Teemo while you save. Teemo is the carry and holds its items."
  - Front row, left to right: Kobuko (main tank); Rek'Sai.
  - Back row, left to right: Teemo (carry) holding Spear of Shojin; Veigar.
  - Traits on: 3 Sprykin, 2 Blackthorn, 2 Brawler.
- **Mid** (level 6, around stage 3; 6 units): "Add Alistar and LeBlanc, then stay at level 6 and roll for 3-star Alistar, LeBlanc and Teemo."
  - Front row, left to right: [new] Alistar 2-star (main tank) holding Warmog's Armor; Kobuko; Rek'Sai.
  - Back row, left to right: Teemo 2-star (carry) holding Jeweled Gauntlet, Striker's Flail; Veigar; [new] LeBlanc 2-star.
  - Traits on: 3 Brawler, 3 Sprykin, 2 Blackthorn, 2 Spellweaver.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Teemo carries from the back, protected by Alistar." Sold since: 1.
  - Front row, left to right: Alistar 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Gargoyle Stoneplate.
  - Third row, left to right: [new] Morgana holding Morellonomicon, Void Staff; [new] Hecarim; [new] Sentinel; Kobuko.
  - Back row, left to right: Teemo 3-star (carry) holding Jeweled Gauntlet, Striker's Flail, Spear of Shojin; LeBlanc 3-star holding Spear of Shojin, Rabadon's Deathcap; Veigar.
  - Traits on: 3 Invoker, 3 Elderwood, 3 Sprykin, 2 Brawler, 2 Spellweaver, 2 Vanguard.

### Adaptor Sivir (`da-18-sivir`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Yorick, Cinderling, Gromp and Scuttlecrab while you save. Cinderling holds the carry's items for now."
  - Front row, left to right: Scuttlecrab (main tank); Yorick.
  - Back row, left to right: Cinderling (carry) holding Blue Buff, Infinity Edge; Gromp.
  - Traits on: 3 Riftbeast, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add six units from the finished board. Cinderling keeps the items until you find Sivir." Sold since: 3.
  - Front row, left to right: [new] Amumu (main tank) holding Warmog's Armor; [new] Lillia; [new] Shen; [new] Rakan.
  - Second row, left to right: [new] Nidalee.
  - Back row, left to right: Cinderling (carry) holding Blue Buff, Infinity Edge; [new] Kog'Maw.
  - Traits on: 1 Caustic, 2 Adaptor, 2 Defender, 2 Fae, 2 Inferno, 2 Juggernaut.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Sivir carries from the back, protected by Amumu and Rakan." Sold since: 1.
  - Front row, left to right: Amumu (main tank) holding Warmog's Armor, Spirit Visage, Gargoyle Stoneplate; Lillia holding Protector's Vow, Protector's Vow; [new] Sentinel; Shen; Rakan.
  - Second row, left to right: Nidalee holding Sterak's Gage, Bloodthirster, Edge of Night.
  - Back row, left to right: [new] Sivir (carry) holding Infinity Edge, Deathblade, Blue Buff; Kog'Maw.
  - Traits on: 1 Caustic, 2 Adaptor, 2 Defender, 2 Fae, 2 Inferno, 2 Invoker, 2 Juggernaut, 2 Primal, 2 Vanguard.

### Sprykin Azir (`da-18-azir`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Yorick, Yunara and Azir while you save. Azir is the carry and holds its items."
  - Front row, left to right: Yorick (main tank).
  - Back row, left to right: Azir (carry) holding Guinsoo's Rageblade; Karma; Yunara.
  - Traits on: 3 Blossom, 2 Executioner, 2 Summoner.
- **Mid** (level 7, around stage 4; 7 units): "Add six units from the finished board, then stay at level 7 and roll for 3-star Teemo, Azir and Rammus." Sold since: 3.
  - Front row, left to right: [new] Rammus 2-star (main tank) holding Crownguard, Gargoyle Stoneplate, Gargoyle Stoneplate.
  - Third row, left to right: [new] Fiddlesticks.
  - Back row, left to right: Azir 2-star (carry) holding Guinsoo's Rageblade, Rabadon's Deathcap, Hextech Gunblade; [new] Zyra holding Void Staff, Morellonomicon; [new] Veigar; [new] Teemo 2-star; [new] Soraka.
  - Traits on: 2 Flora Fatalis, 1 Thornmaiden, 3 Sprykin, 2 Blackthorn, 2 Defender, 2 Executioner, 2 Spellweaver, 2 Summoner.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Azir carries from the back, protected by Rammus."
  - Front row, left to right: Rammus 3-star (main tank) holding Crownguard, Gargoyle Stoneplate, Gargoyle Stoneplate.
  - Third row, left to right: Zyra holding Void Staff, Morellonomicon; Fiddlesticks.
  - Back row, left to right: Azir 3-star (carry) holding Guinsoo's Rageblade, Rabadon's Deathcap, Hextech Gunblade; Veigar; Teemo 3-star; Soraka.
  - Traits on: 2 Flora Fatalis, 1 Thornmaiden, 3 Sprykin, 2 Blackthorn, 2 Defender, 2 Executioner, 2 Spellweaver, 2 Summoner.

### Vanguard Elise (`da-18-elise`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Camille, Caitlyn, Elise and Diana while you save. Elise is the carry and holds its items."
  - Front row, left to right: Elise (carry) holding Guinsoo's Rageblade, Titan's Resolve.
  - Third row, left to right: Diana; Camille.
  - Back row, left to right: Caitlyn.
  - Traits on: 3 Coven, 2 Ravager, 2 Vanguard.
- **Mid** (level 6, around stage 3; 5 units): "Add Cassiopeia, then stay at level 6 and roll for 3-star Elise and Cassiopeia."
  - Front row, left to right: Elise 2-star (carry) holding Titan's Resolve, Guinsoo's Rageblade.
  - Third row, left to right: Diana; Camille.
  - Back row, left to right: Caitlyn; [new] Cassiopeia 2-star.
  - Traits on: 4 Coven, 2 Ravager, 2 Vanguard.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Elise carries from the front, protected by Sentinel." Sold since: 2.
  - Front row, left to right: Elise 3-star (carry) holding Titan's Resolve, Guinsoo's Rageblade, Gargoyle Stoneplate.
  - Third row, left to right: [new] Morgana holding Void Staff, Morellonomicon, Jeweled Gauntlet; Diana; [new] Hecarim; [new] Sentinel (main tank).
  - Back row, left to right: Cassiopeia 3-star holding Spear of Shojin, Hextech Gunblade, Archangel's Staff; [new] Alune.
  - Traits on: 1 Attuned, 4 Vanguard, 3 Coven, 2 Invoker, 2 Lunar, 2 Spellweaver.

### Spellweaver Veigar (`da-18-veigar`, Level 5 reroll (1-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Rek'Sai, Veigar and Teemo while you save. Veigar is the carry and holds its items."
  - Front row, left to right: Kobuko (main tank); Rek'Sai.
  - Back row, left to right: Veigar (carry) holding Blue Buff, Dawncore; Teemo.
  - Traits on: 3 Sprykin, 2 Blackthorn, 2 Brawler.
- **Mid** (level 5, around stage 3; 5 units): "Add Ornn, then stay at level 5 and roll for 3-star Ornn, Rek'Sai and Veigar."
  - Front row, left to right: [new] Ornn 2-star (main tank) holding Warmog's Armor; Rek'Sai 2-star; Kobuko.
  - Back row, left to right: Veigar 2-star (carry) holding Jeweled Gauntlet, Dawncore; Teemo.
  - Traits on: 3 Sprykin, 2 Blackthorn, 2 Brawler.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Veigar carries from the back, protected by Ornn." Sold since: 2.
  - Front row, left to right: Ornn 3-star (main tank) holding Warmog's Armor, Crownguard, Gargoyle Stoneplate.
  - Third row, left to right: Rek'Sai 3-star; [new] Alistar 3-star; [new] Fiddlesticks.
  - Back row, left to right: Veigar 3-star (carry) holding Jeweled Gauntlet, Blue Buff, Dawncore; [new] LeBlanc 3-star holding Void Staff, Morellonomicon; [new] Cassiopeia.
  - Traits on: 4 Spellweaver, 3 Elderwood, 2 Blackthorn, 2 Brawler, 2 Defender, 1 Flora Fatalis.

### Adaptor Aphelios (`da-18-aphelios-2`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Camille, Leona, Akali and Shen while you save. Akali holds the carry's items for now."
  - Front row, left to right: Shen (main tank); Leona; Camille.
  - Second row, left to right: Akali (carry) holding Sterak's Gage, Infinity Edge.
  - Traits on: 2 Defender, 2 Inferno, 2 Ravager.
- **Mid** (level 7, early stage 4; 7 units): "Add six units from the finished board. Akali keeps the items until you find Aphelios." Sold since: 3.
  - Front row, left to right: [new] Amumu (main tank) holding Protector's Vow; [new] Vi; [new] Diana.
  - Second row, left to right: Akali (carry) holding Sterak's Gage, Infinity Edge, Guinsoo's Rageblade; [new] Nidalee.
  - Back row, left to right: [new] Varus; [new] Kog'Maw.
  - Traits on: 1 Caustic, 3 Adaptor, 3 Inferno, 2 Juggernaut, 2 Primal, 2 Ravager.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Aphelios carries from the back, protected by Amumu and Vi." Sold since: 1.
  - Front row, left to right: Amumu (main tank) holding Protector's Vow, Protector's Vow, Warmog's Armor; [new] Sentinel; Vi.
  - Second row, left to right: Nidalee holding Spear of Shojin, Sterak's Gage, Infinity Edge; Diana.
  - Back row, left to right: [new] Aphelios (carry) holding Infinity Edge, Guinsoo's Rageblade, Kraken's Fury; Kog'Maw; Varus.
  - Traits on: 1 Caustic, 2 Adaptor, 2 Inferno, 2 Invoker, 2 Juggernaut, 2 Lunar, 2 Primal, 2 Rapidfire, 2 Vanguard.

### Juggernaut and Primal Zyra (`da-18-zyra`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Yorick, Karma and Yunara while you save. Karma holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma (carry) holding Spear of Shojin, Archangel's Staff; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Scuttlecrab, Vi, Amumu and Nidalee for a stronger board. Karma keeps the items until you find Zyra." Sold since: 1.
  - Front row, left to right: [new] Amumu (main tank) holding Warmog's Armor; [new] Vi; [new] Scuttlecrab; Rakan; Yorick.
  - Back row, left to right: Karma (carry) holding Spear of Shojin, Archangel's Staff; [new] Nidalee.
  - Traits on: 5 Juggernaut, 2 Primal.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Zyra carries from the back, protected by Amumu and Rakan." Sold since: 1.
  - Front row, left to right: Amumu (main tank) holding Warmog's Armor, Bramble Vest, Dragon's Claw; [new] Maokai; Vi; Scuttlecrab; Rakan; Yorick.
  - Back row, left to right: [new] Zyra (carry) holding Spear of Shojin, Archangel's Staff, Hextech Gunblade; Nidalee holding Guinsoo's Rageblade, Archangel's Staff, Void Staff; [new] Ivern holding Spear of Shojin, Guinsoo's Rageblade.
  - Traits on: 6 Juggernaut, 1 Greenfather, 1 Old Growth, 1 Thornmaiden, 2 Primal, 2 Summoner.

### Summoner Malphite (`da-18-malphite`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Yorick, Karma and Yunara while you save. Karma holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma (carry) holding Spear of Shojin, Void Staff; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Azir, Fiddlesticks, Amumu, Soraka and Zyra for a stronger board. Karma keeps the items until you find Malphite." Sold since: 2.
  - Front row, left to right: [new] Amumu (main tank); [new] Fiddlesticks; Yorick.
  - Back row, left to right: Karma (carry) holding Spear of Shojin, Void Staff; [new] Azir; [new] Soraka; [new] Zyra.
  - Traits on: 3 Summoner, 2 Flora Fatalis, 1 Thornmaiden, 2 Executioner, 2 Juggernaut, 2 Spellweaver.
- **Late** (level 8, around stage 5; 8 units): "The finished board: Zyra carries from the back, protected by Malphite." Sold since: 1.
  - Front row, left to right: [new] Malphite (main tank) holding Gargoyle Stoneplate, Warmog's Armor, Crownguard.
  - Third row, left to right: [new] Kennen; Fiddlesticks; Amumu; Yorick.
  - Back row, left to right: Zyra (carry) holding Spear of Shojin, Void Staff, Archangel's Staff; Soraka holding Rabadon's Deathcap, Adaptive Helm, Jeweled Gauntlet; Azir.
  - Traits on: 3 Summoner, 2 Flora Fatalis, 1 Monolith, 1 Thornmaiden, 3 Executioner, 2 Blackthorn, 2 Inferno, 2 Juggernaut.

### Solar Akali (`da-18-akali-ad`, Level 5 reroll (1-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Akali, Camille, Leona and Ornn while you save."
  - Front row, left to right: Leona (main tank); Ornn; Camille; Akali.
  - Traits on: 2 Defender, 2 Ravager.
- **Mid** (level 5, around stage 3; 5 units): "Add Varus, then stay at level 5 and roll for 3-star Akali, Camille, Leona, Ornn and Varus."
  - Front row, left to right: Ornn 2-star (main tank) holding Gargoyle Stoneplate; Leona 2-star; Camille 2-star.
  - Second row, left to right: Akali 2-star (carry) holding Jeweled Gauntlet, Hand of Justice.
  - Back row, left to right: [new] Varus 2-star.
  - Traits on: 2 Defender, 2 Inferno, 2 Ravager.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Akali carries up close, joining once the fight starts, protected by Ornn."
  - Front row, left to right: Ornn 3-star (main tank) holding Gargoyle Stoneplate, Crownguard, Warmog's Armor.
  - Third row, left to right: Akali 3-star (carry) holding Jeweled Gauntlet, Hand of Justice, Edge of Night; Camille 3-star holding Sterak's Gage, Quicksilver, Infinity Edge; [new] Sejuani; Leona 3-star.
  - Back row, left to right: Varus 3-star holding Spear of Shojin, Last Whisper, Infinity Edge; [new] Kayle.
  - Traits on: 3 Solar, 2 Defender, 2 Inferno, 2 Rapidfire, 2 Ravager.

### Riftbeast Sivir (`da-18-sivir-2`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Yorick, Cinderling, Gromp and Scuttlecrab while you save. Cinderling holds the carry's items for now."
  - Front row, left to right: Scuttlecrab (main tank); Yorick.
  - Back row, left to right: Cinderling (carry) holding Infinity Edge, Spear of Shojin; Gromp.
  - Traits on: 3 Riftbeast, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add six units from the finished board. Cinderling keeps the items until you find Sivir." Sold since: 3.
  - Front row, left to right: [new] Malphite (main tank) holding Gargoyle Stoneplate; [new] Sentinel; [new] Krug; [new] Rek'Sai.
  - Second row, left to right: [new] Nidalee.
  - Back row, left to right: Cinderling (carry) holding Infinity Edge, Spear of Shojin; [new] Kog'Maw.
  - Traits on: 1 Caustic, 1 Monolith, 3 Riftbeast, 2 Adaptor, 2 Blackthorn, 2 Brawler, 2 Invoker.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Sivir carries from the back, protected by Malphite."
  - Front row, left to right: Malphite (main tank) holding Gargoyle Stoneplate, Warmog's Armor, Crownguard.
  - Third row, left to right: Nidalee holding Infinity Edge, Sterak's Gage, Spear of Shojin; Krug; Sentinel; Rek'Sai.
  - Back row, left to right: [new] Sivir (carry) holding Infinity Edge, Red Buff, Striker's Flail; Cinderling; Kog'Maw.
  - Traits on: 1 Caustic, 1 Monolith, 3 Riftbeast, 2 Adaptor, 2 Blackthorn, 2 Brawler, 2 Hunter, 2 Invoker, 2 Primal.

### Juggernaut Ashe (`da-18-ashe`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Rakan, Yorick and Yunara while you save. Yunara holds the carry's items for now."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Yunara (carry) holding Spear of Shojin, Infinity Edge; Karma.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 5, early stage 4; 5 units): "Add Vi for a stronger board. Yunara keeps the items until you find Ashe."
  - Front row, left to right: [new] Vi (main tank); Rakan; Yorick.
  - Back row, left to right: Yunara (carry) holding Spear of Shojin, Infinity Edge; Karma.
  - Traits on: 3 Blossom, 3 Juggernaut.
- **Late** (level 8, around stage 5; 8 units): "The finished board: Ashe carries from the back, protected by Amumu and Rakan." Sold since: 3.
  - Front row, left to right: [new] Amumu (main tank) holding Warmog's Armor, Bramble Vest, Dragon's Claw; [new] Taric; [new] Maokai; Vi; Rakan.
  - Back row, left to right: [new] Ashe (carry) holding Spear of Shojin, Last Whisper, Red Buff; [new] Sivir holding Infinity Edge, Striker's Flail, Spear of Shojin; [new] Ivern.
  - Traits on: 1 Emerald Aspect, 1 Greenfather, 1 Old Growth, 4 Juggernaut, 2 Hunter, 2 Primal, 2 Vanguard.

### Executioner Ezreal (`da-18-ezreal`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Ornn, Xayah, Shen and LeBlanc while you save. Xayah holds the carry's items for now."
  - Front row, left to right: Shen (main tank); Ornn.
  - Back row, left to right: Xayah (carry) holding Spear of Shojin, Last Whisper; LeBlanc holding Spear of Shojin.
  - Traits on: 3 Elderwood, 2 Defender.
- **Mid** (level 7, early stage 4; 7 units): "Add Alistar, Yunara, Fiddlesticks, Ahri and Sett for a stronger board. Xayah keeps the items until you find Ezreal." Sold since: 2.
  - Front row, left to right: [new] Sett (main tank) holding Warmog's Armor; [new] Fiddlesticks; [new] Alistar; Ornn.
  - Back row, left to right: Xayah (carry) holding Spear of Shojin, Last Whisper; [new] Yunara; [new] Ahri.
  - Traits on: 3 Blossom, 3 Elderwood, 2 Brawler, 2 Defender, 2 Spellweaver, 1 Flora Fatalis.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Ezreal carries from the back, protected by Sett and Ornn." Sold since: 1.
  - Front row, left to right: Sett (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Sunfire Cape; Fiddlesticks; Alistar; Ornn.
  - Back row, left to right: [new] Ezreal (carry) holding Spear of Shojin, Last Whisper, Deathblade; Ahri holding Executioner Emblem, Spear of Shojin, Void Staff; Yunara; [new] Soraka.
  - Traits on: 4 Executioner, 2 Flora Fatalis, 3 Blossom, 3 Elderwood, 2 Brawler, 2 Defender, 2 Spellweaver.

### Fae and Sprykin Tristana (`da-18-tristana`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Varus, Xayah and Hecarim while you save."
  - Front row, left to right: Hecarim (main tank); Rakan.
  - Back row, left to right: Varus; Xayah.
  - Traits on: 2 Fae, 2 Rapidfire, 2 Vanguard.
- **Mid** (level 7, around stage 4; 7 units): "Add six units from the finished board, then stay at level 7 and roll for 3-star Rammus, Tristana and Vi." Sold since: 3.
  - Front row, left to right: [new] Rammus 2-star (main tank) holding Gargoyle Stoneplate, Spirit Visage, Warmog's Armor.
  - Third row, left to right: [new] Lillia; [new] Vi 2-star; [new] Kobuko; Rakan.
  - Back row, left to right: [new] Tristana 2-star (carry) holding Guinsoo's Rageblade, Hextech Gunblade, Giant Slayer; [new] Sivir holding Fae Emblem, Last Whisper, Red Buff.
  - Traits on: 4 Fae, 3 Sprykin, 2 Defender, 2 Hunter, 2 Juggernaut, 2 Primal.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Tristana carries from the back, protected by Rammus."
  - Front row, left to right: Rammus 3-star (main tank) holding Gargoyle Stoneplate, Spirit Visage, Warmog's Armor.
  - Third row, left to right: Lillia; Vi 3-star; Kobuko; Rakan.
  - Back row, left to right: Tristana 3-star (carry) holding Guinsoo's Rageblade, Hextech Gunblade, Giant Slayer; Sivir holding Fae Emblem, Last Whisper, Red Buff.
  - Traits on: 4 Fae, 3 Sprykin, 2 Defender, 2 Hunter, 2 Juggernaut, 2 Primal.

### Solar and Elderwood Kayle (`da-18-kayle`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Leona, Ornn, Sejuani and Kayle while you save. Ornn holds the carry's items for now."
  - Front row, left to right: Ornn (main tank) holding Gargoyle Stoneplate; Sejuani; Leona.
  - Back row, left to right: Kayle (carry) holding Guinsoo's Rageblade.
  - Traits on: 3 Solar, 2 Defender.
- **Mid** (level 6, around stage 3; 6 units): "Add Rakan and Xayah, then stay at level 6 and roll for your 3-stars."
  - Front row, left to right: Ornn 2-star (main tank) holding Gargoyle Stoneplate; Sejuani 2-star; Leona 2-star; [new] Rakan 2-star.
  - Back row, left to right: Kayle 2-star (carry) holding Guinsoo's Rageblade, Flickerblades; [new] Xayah 2-star.
  - Traits on: 3 Solar, 2 Defender, 2 Fae, 2 Juggernaut, 2 Rapidfire.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Kayle carries from the back, protected by Ornn."
  - Front row, left to right: Ornn 3-star (main tank) holding Gargoyle Stoneplate, Warmog's Armor, Spirit Visage.
  - Third row, left to right: Leona 3-star; Sejuani 3-star; Rakan 3-star; [new] Hecarim.
  - Back row, left to right: Kayle 3-star (carry) holding Guinsoo's Rageblade, Flickerblades, Rabadon's Deathcap; Xayah 3-star holding Guinsoo's Rageblade, Red Buff, Deathblade.
  - Traits on: 3 Solar, 3 Elderwood, 2 Defender, 2 Fae, 2 Juggernaut, 2 Rapidfire, 2 Vanguard.

### Defender Cassiopeia (`da-18-cassiopeia`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Leona, Ornn and LeBlanc while you save."
  - Front row, left to right: Leona (main tank); Ornn.
  - Back row, left to right: Karma; LeBlanc.
  - Traits on: 2 Defender, 2 Spellweaver.
- **Mid** (level 7, around stage 4; 7 units): "Add Shen, Cassiopeia, Fiddlesticks, Rammus and Lillia, then stay at level 7 and roll for your 3-stars." Sold since: 2.
  - Front row, left to right: [new] Rammus 2-star (main tank) holding Ionic Spark, Sunfire Cape, Steadfast Heart; [new] Fiddlesticks 2-star holding Titan's Resolve, Adaptive Helm, Crownguard; [new] Lillia holding Thief's Gloves; Ornn 2-star; [new] Shen; Leona.
  - Back row, left to right: [new] Cassiopeia 2-star (carry) holding Spear of Shojin, Hextech Gunblade, Archangel's Staff.
  - Traits on: 6 Defender, 2 Spellweaver, 1 Flora Fatalis.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Cassiopeia carries from the back, protected by Rammus and Leona."
  - Front row, left to right: Rammus 3-star (main tank) holding Ionic Spark, Sunfire Cape, Steadfast Heart; Fiddlesticks 3-star holding Titan's Resolve, Adaptive Helm, Crownguard; Lillia holding Thief's Gloves; Ornn 3-star; Shen; Leona.
  - Back row, left to right: Cassiopeia 3-star (carry) holding Spear of Shojin, Hextech Gunblade, Archangel's Staff.
  - Traits on: 6 Defender, 2 Spellweaver, 1 Flora Fatalis.

### Juggernaut Caitlyn (`da-18-caitlyn`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Rakan, Yorick, Caitlyn and Tristana while you save."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Caitlyn; Tristana.
  - Traits on: 2 Fae, 2 Hunter, 2 Juggernaut.
- **Mid** (level 6, around stage 3; 6 units): "Add Scuttlecrab and Sejuani, then stay at level 6 and roll for 3-star Caitlyn, Scuttlecrab and Sejuani."
  - Front row, left to right: [new] Scuttlecrab 2-star (main tank) holding Spirit Visage; [new] Sejuani 2-star; Rakan; Yorick.
  - Back row, left to right: Caitlyn 2-star (carry) holding Guinsoo's Rageblade, Kraken's Fury; Tristana.
  - Traits on: 4 Juggernaut, 2 Fae, 2 Hunter.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Caitlyn carries from the back, protected by Scuttlecrab." Sold since: 1.
  - Front row, left to right: Scuttlecrab 3-star (main tank) holding Spirit Visage, Gargoyle Stoneplate, Warmog's Armor.
  - Third row, left to right: [new] Vi; Sejuani 3-star; Rakan.
  - Back row, left to right: Caitlyn 3-star (carry) holding Guinsoo's Rageblade, Kraken's Fury, Hextech Gunblade; [new] Sivir holding Infinity Edge, Last Whisper, Red Buff; Tristana.
  - Traits on: 4 Juggernaut, 3 Hunter, 2 Fae, 2 Primal.

### Fae Xayah (`da-18-xayah`, Level 5 reroll (1-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Ornn, Rakan, Varus and Xayah while you save. Xayah is the carry and holds its items."
  - Front row, left to right: Ornn (main tank); Rakan.
  - Back row, left to right: Xayah (carry) holding Guinsoo's Rageblade, Deathblade; Varus.
  - Traits on: 2 Fae, 2 Rapidfire.
- **Mid** (level 5, around stage 3; 5 units): "Add Leona, then stay at level 5 and roll for 3-star Leona, Rakan and Xayah."
  - Front row, left to right: Rakan 2-star (main tank) holding Gargoyle Stoneplate; [new] Leona 2-star; Ornn.
  - Back row, left to right: Xayah 2-star (carry) holding Deathblade, Kraken's Fury; Varus.
  - Traits on: 2 Defender, 2 Fae, 2 Rapidfire.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Xayah carries from the back, protected by Rakan and Leona." Sold since: 2.
  - Front row, left to right: Rakan 3-star (main tank) holding Gargoyle Stoneplate, Spirit Visage, Warmog's Armor; [new] Sejuani 3-star holding Evenshroud, Sunfire Cape; [new] Lillia holding Protector's Vow, Adaptive Helm; Leona 3-star.
  - Second row, left to right: [new] Diana.
  - Back row, left to right: Xayah 3-star (carry) holding Deathblade, Kraken's Fury, Giant Slayer; [new] Kayle 3-star holding Rabadon's Deathcap, Guinsoo's Rageblade; [new] Tristana.
  - Traits on: 4 Fae, 3 Solar, 2 Defender, 2 Juggernaut, 2 Rapidfire, 2 Vanguard.

### Solar and Inferno Kayle (`da-18-kayle-2`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Leona, Varus, Shen and Kayle while you save. Kayle is the carry and holds its items."
  - Front row, left to right: Shen (main tank); Leona.
  - Back row, left to right: Kayle (carry) holding Guinsoo's Rageblade; Varus.
  - Traits on: 2 Defender, 2 Inferno, 2 Rapidfire.
- **Mid** (level 6, around stage 3; 5 units): "Add Sejuani, then stay at level 6 and roll for 3-star Leona, Varus, Kayle, Sejuani and Shen."
  - Front row, left to right: [new] Sejuani 2-star (main tank) holding Gargoyle Stoneplate; Shen 2-star; Leona 2-star.
  - Back row, left to right: Kayle 2-star (carry) holding Guinsoo's Rageblade, Rabadon's Deathcap; Varus 2-star.
  - Traits on: 3 Solar, 2 Defender, 2 Inferno, 2 Rapidfire.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Kayle carries from the back, protected by Sejuani."
  - Front row, left to right: Sejuani 3-star (main tank) holding Gargoyle Stoneplate, Spirit Visage, Warmog's Armor.
  - Third row, left to right: [new] Diana; Leona 3-star; Shen 3-star; [new] Amumu.
  - Back row, left to right: Kayle 3-star (carry) holding Guinsoo's Rageblade, Rabadon's Deathcap, Red Buff; Varus 3-star holding Lunar Emblem; [new] Aphelios holding Last Whisper.
  - Traits on: 3 Solar, 3 Inferno, 3 Lunar, 3 Rapidfire, 2 Defender, 2 Juggernaut.

### Blackthorn Warwick (`da-18-warwick`, Level 6 reroll (2-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Rek'Sai, Murkwolf and Warwick while you save. Warwick is the carry and holds its items."
  - Front row, left to right: Kobuko (main tank); Rek'Sai.
  - Second row, left to right: Warwick (carry) holding Spear of Shojin, Titan's Resolve.
  - Third row, left to right: Murkwolf.
  - Traits on: 2 Blackthorn, 2 Brawler, 2 Ravager.
- **Mid** (level 6, around stage 3; 5 units): "Add Krug, then stay at level 6 and roll for 3-star Murkwolf, Warwick and Krug."
  - Front row, left to right: [new] Krug 2-star (main tank); Kobuko; Rek'Sai.
  - Second row, left to right: Warwick 2-star (carry) holding Sterak's Gage, Titan's Resolve.
  - Third row, left to right: Murkwolf 2-star.
  - Traits on: 3 Brawler, 2 Blackthorn, 2 Ravager.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Warwick carries up close, protected by Malphite and Rek'Sai." Sold since: 1.
  - Front row, left to right: [new] Malphite (main tank) holding Crownguard, Gargoyle Stoneplate, Warmog's Armor; Rek'Sai; Krug 3-star.
  - Second row, left to right: Warwick 3-star (carry) holding Sterak's Gage, Titan's Resolve, Spear of Shojin; [new] Brambleback holding Thief's Gloves; [new] Akali.
  - Third row, left to right: Murkwolf 3-star holding Edge of Night, Quicksilver, Hand of Justice.
  - Back row, left to right: [new] Azir.
  - Traits on: 1 Monolith, 4 Blackthorn, 4 Ravager, 3 Riftbeast, 2 Brawler.

### Blossom Ashe (`da-18-ashe-2`, Fast 9)

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Rakan, Yorick and Yunara while you save."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Cinderling, Amumu and Sett for a stronger board."
  - Front row, left to right: [new] Sett (main tank) holding Warmog's Armor; [new] Amumu; Rakan; Yorick.
  - Back row, left to right: [new] Cinderling; Karma; Yunara.
  - Traits on: 4 Blossom, 3 Juggernaut.
- **Late** (level 9, around stage 5; 8 units): "The finished board: Ashe carries from the back, protected by Sett." Sold since: 3.
  - Front row, left to right: Sett (main tank) holding Warmog's Armor, Spirit Visage, Steadfast Heart.
  - Third row, left to right: [new] Elder Dragon holding Infinity Edge, Sterak's Gage, Striker's Flail; [new] Kennen; Yorick; Amumu; [new] Gnar.
  - Back row, left to right: [new] Ashe (carry) holding Spear of Shojin, Red Buff, Last Whisper; Cinderling.
  - Traits on: 1 Apex Predator, 3 Blossom, 3 Riftbeast, 2 Brawler, 2 Hunter, 2 Inferno, 2 Juggernaut.

### Vanguard Aphelios (`da-18-aphelios-3`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Ornn, Varus, Xayah and Shen while you save. Xayah holds the carry's items for now."
  - Front row, left to right: Shen (main tank); Ornn.
  - Back row, left to right: Xayah (carry) holding Last Whisper, Red Buff; Varus.
  - Traits on: 2 Defender, 2 Inferno, 2 Rapidfire.
- **Mid** (level 7, early stage 4; 7 units): "Add six units from the finished board. Xayah keeps the items until you find Aphelios." Sold since: 3.
  - Front row, left to right: [new] Sentinel (main tank) holding Protector's Vow; [new] Hecarim; [new] Brambleback; [new] Diana.
  - Back row, left to right: Xayah (carry) holding Last Whisper, Red Buff; [new] Mama Beak; [new] Zyra.
  - Traits on: 1 Thornmaiden, 3 Riftbeast, 3 Vanguard, 2 Rapidfire, 2 Ravager, 2 Summoner.
- **Late** (level 8, around stage 5; 8 units): "The finished board: Aphelios carries from the back, protected by Sentinel and Hecarim." Sold since: 1.
  - Front row, left to right: Sentinel (main tank) holding Protector's Vow, Protector's Vow, Warmog's Armor; [new] Taric; Hecarim.
  - Second row, left to right: Diana; Brambleback holding Edge of Night, Quicksilver, Sterak's Gage.
  - Back row, left to right: [new] Aphelios (carry) holding Red Buff, Deathblade, Giant Slayer; Zyra; Mama Beak holding Last Whisper.
  - Traits on: 1 Emerald Aspect, 1 Thornmaiden, 4 Vanguard, 3 Riftbeast, 2 Lunar, 2 Rapidfire, 2 Ravager, 2 Summoner.

### Invoker Morgana (`da-18-morgana`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Pebbles, Teemo and Rammus while you save. Teemo holds the carry's items for now."
  - Front row, left to right: Rammus (main tank); Kobuko.
  - Back row, left to right: Teemo (carry) holding Void Staff, Morellonomicon; Pebbles.
  - Traits on: 3 Sprykin, 2 Invoker.
- **Mid** (level 7, early stage 4; 7 units): "Add Diana, Hecarim, Kog'Maw, Brambleback and Sentinel for a stronger board. Teemo keeps the items until you find Morgana." Sold since: 2.
  - Front row, left to right: [new] Sentinel (main tank) holding Protector's Vow; [new] Hecarim; [new] Brambleback; [new] Diana.
  - Back row, left to right: Teemo (carry) holding Void Staff, Morellonomicon; Pebbles; [new] Kog'Maw.
  - Traits on: 1 Caustic, 4 Invoker, 3 Riftbeast, 3 Vanguard, 2 Ravager.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Morgana carries up close, joining once the fight starts, protected by Sentinel and Hecarim." Sold since: 1.
  - Front row, left to right: Sentinel (main tank) holding Protector's Vow, Warmog's Armor, Adaptive Helm; [new] Taric; Hecarim.
  - Second row, left to right: Brambleback holding Edge of Night, Giant Slayer, Quicksilver; Diana.
  - Third row, left to right: [new] Morgana (carry) holding Morellonomicon, Rabadon's Deathcap, Void Staff.
  - Back row, left to right: Pebbles; [new] Alune holding Invoker Emblem; Kog'Maw.
  - Traits on: 5 Invoker, 1 Attuned, 1 Caustic, 1 Emerald Aspect, 4 Vanguard, 3 Riftbeast, 2 Lunar, 2 Ravager.

### Elderwood Ezreal (`da-18-ezreal-2`, Fast 8)

- **Mid** (level 7, early stage 4; 7 units): "Add seven units from the finished board."
  - Front row, left to right: Hecarim (main tank) holding Ionic Spark; Fiddlesticks; Alistar; Ornn.
  - Back row, left to right: Xayah; LeBlanc; Soraka.
  - Traits on: 2 Flora Fatalis, 5 Elderwood, 2 Defender, 2 Spellweaver.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Ezreal carries from the back, protected by Hecarim and Alistar."
  - Front row, left to right: Hecarim (main tank) holding Ionic Spark, Sunfire Cape, Warmog's Armor; Fiddlesticks; Alistar; Ornn.
  - Second row, left to right: [new] Kennen.
  - Back row, left to right: [new] Ezreal (carry) holding Infinity Edge, Spear of Shojin, Striker's Flail; LeBlanc; Soraka; Xayah.
  - Traits on: 2 Flora Fatalis, 6 Elderwood, 3 Executioner, 2 Defender, 2 Spellweaver.

### Vanguard Morgana (`da-18-morgana-2`, Fast 9)

- **Mid** (level 4, early stage 4; 4 units): "Add Elise, Cassiopeia, Diana and Sentinel for a stronger board."
  - Front row, left to right: Sentinel (main tank) holding Gargoyle Stoneplate; Elise; Diana.
  - Back row, left to right: Cassiopeia.
  - Traits on: 3 Vanguard.
- **Late** (level 9, around stage 5; 8 units): "The finished board: Morgana carries up close, joining once the fight starts, protected by Sentinel and Elise."
  - Front row, left to right: Sentinel (main tank) holding Gargoyle Stoneplate, Protector's Vow, Warmog's Armor; [new] Taric; Elise.
  - Second row, left to right: Diana; [new] Elder Dragon.
  - Third row, left to right: [new] Morgana (carry) holding Morellonomicon, Rabadon's Deathcap, Void Staff.
  - Back row, left to right: Cassiopeia; [new] Alune.
  - Traits on: 1 Apex Predator, 1 Attuned, 1 Emerald Aspect, 4 Vanguard, 3 Coven, 3 Riftbeast, 2 Invoker, 2 Lunar, 2 Spellweaver.

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`, Fast 8)

- **Early** (level 5, around stage 2; 4 units): "Play Karma, Rakan, Yorick and Yunara while you save."
  - Front row, left to right: Rakan (main tank); Yorick.
  - Back row, left to right: Karma; Yunara.
  - Traits on: 3 Blossom, 2 Juggernaut.
- **Mid** (level 7, early stage 4; 7 units): "Add Vi, Sett, Sivir and Zyra for a stronger board." Sold since: 1.
  - Front row, left to right: [new] Sett (main tank) holding Bramble Vest; [new] Vi; Rakan; Yorick.
  - Back row, left to right: Karma; [new] Sivir; [new] Zyra.
  - Traits on: 1 Thornmaiden, 3 Blossom, 3 Juggernaut, 2 Primal, 2 Summoner.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Ahri carries from the back, protected by Sett and Yorick." Sold since: 1.
  - Front row, left to right: Sett (main tank) holding Bramble Vest, Dragon's Claw, Warmog's Armor; Vi; Yorick.
  - Second row, left to right: [new] Gnar.
  - Back row, left to right: [new] Ashe holding Red Buff, Spear of Shojin, Last Whisper; [new] Ahri (carry) holding Spear of Shojin, Jeweled Gauntlet, Striker's Flail; Karma; Sivir; Zyra.
  - Traits on: 1 Thornmaiden, 5 Blossom, 2 Brawler, 2 Hunter, 2 Juggernaut, 2 Primal, 2 Spellweaver, 2 Summoner.

### Juggernaut and Hunter Zyra (`da-18-zyra-2`, Fast 8)

- **Mid** (level 6, early stage 4; 6 units): "Add six units from the finished board."
  - Front row, left to right: Amumu (main tank); Vi; Scuttlecrab; Sejuani; Yorick.
  - Back row, left to right: Sivir.
  - Traits on: 5 Juggernaut, 2 Primal.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Zyra carries from the back, protected by Maokai and Sejuani."
  - Front row, left to right: [new] Maokai (main tank) holding Gargoyle Stoneplate, Spirit Visage, Warmog's Armor; Amumu; Vi; Scuttlecrab; Sejuani; Yorick.
  - Back row, left to right: [new] Zyra (carry) holding Archangel's Staff, Archangel's Staff, Hextech Gunblade; [new] Ashe; Sivir.
  - Traits on: 6 Juggernaut, 1 Old Growth, 1 Thornmaiden, 2 Hunter, 2 Primal, 2 Summoner.

### Sprykin Veigar (`da-18-veigar-2`, Level 5 reroll (1-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Rek'Sai, Veigar and Teemo while you save. Veigar is the carry and holds its items."
  - Front row, left to right: Kobuko (main tank); Rek'Sai.
  - Back row, left to right: Veigar (carry) holding Blue Buff; Teemo.
  - Traits on: 3 Sprykin, 2 Blackthorn, 2 Brawler.
- **Mid** (level 5, around stage 3; 4 units): "Stay at level 5 and roll for 3-star Kobuko, Rek'Sai and Veigar."
  - Front row, left to right: Rek'Sai 2-star (main tank) holding Warmog's Armor; Kobuko 2-star.
  - Back row, left to right: Veigar 2-star (carry) holding Jeweled Gauntlet, Blue Buff; Teemo.
  - Traits on: 3 Sprykin, 2 Blackthorn, 2 Brawler.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Veigar carries from the back, protected by Rek'Sai and Kobuko."
  - Front row, left to right: Rek'Sai 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Steadfast Heart; Kobuko 3-star; [new] Sett; [new] Rammus; [new] Fiddlesticks.
  - Second row, left to right: [new] Gnar.
  - Back row, left to right: Veigar 3-star (carry) holding Jeweled Gauntlet, Blue Buff, Hextech Gunblade; Teemo holding Void Staff, Morellonomicon.
  - Traits on: 5 Sprykin, 4 Brawler, 2 Blackthorn, 2 Defender, 2 Spellweaver, 1 Flora Fatalis.

### Fae and Defender Tristana (`da-18-tristana-2`, Level 7 reroll (3-cost carry))

- **Late** (level 7, around stage 4; 7 units): "The finished board: Tristana carries from the back, protected by Rammus and Lillia."
  - Front row, left to right: Rammus (main tank) holding Crownguard, Spirit Visage, Warmog's Armor; Lillia; Vi; Rakan.
  - Second row, left to right: Rengar.
  - Back row, left to right: Tristana (carry) holding Guinsoo's Rageblade, Hextech Gunblade, Kraken's Fury; Sivir.
  - Traits on: 1 Rival, 3 Fae, 2 Defender, 2 Hunter, 2 Juggernaut, 2 Primal.

### Solar Aphelios (`da-18-aphelios-4`, Fast 9)

- **Mid** (level 5, early stage 4; 5 units): "Add Leona, Kayle, Sejuani, Diana and Fiddlesticks for a stronger board."
  - Front row, left to right: Fiddlesticks (main tank); Sejuani; Leona.
  - Second row, left to right: Diana.
  - Back row, left to right: Kayle.
  - Traits on: 3 Solar, 2 Defender, 1 Flora Fatalis.
- **Late** (level 9, around stage 5; 9 units): "The finished board: Aphelios carries from the back, protected by Maokai and Leona."
  - Front row, left to right: [new] Maokai (main tank) holding Vanguard Emblem, Gargoyle Stoneplate, Warmog's Armor; [new] Taric; Fiddlesticks; Sejuani; Leona.
  - Second row, left to right: Diana.
  - Back row, left to right: [new] Aphelios (carry) holding Infinity Edge, Kraken's Fury, Kraken's Fury; Kayle; [new] Alune.
  - Traits on: 3 Solar, 1 Attuned, 1 Emerald Aspect, 1 Old Growth, 3 Lunar, 3 Vanguard, 2 Defender, 2 Juggernaut, 2 Rapidfire, 2 Spellweaver, 1 Flora Fatalis.

### Elderwood Hecarim (`da-18-hecarim`, Level 7 reroll (3-cost carry))

- **Mid** (level 7, around stage 4; 7 units): "Add seven units from the finished board, then stay at level 7 and roll for 3-star Hecarim."
  - Front row, left to right: Hecarim (main tank) holding Gargoyle Stoneplate, Ionic Spark; Fiddlesticks; Alistar; Ornn.
  - Second row, left to right: Diana.
  - Back row, left to right: LeBlanc; Ezreal.
  - Traits on: 5 Elderwood, 2 Defender, 2 Spellweaver, 2 Vanguard, 1 Flora Fatalis.
- **Late** (level 8, around stage 4; 8 units): "The finished board: Hecarim carries, protected by Alistar and Ornn."
  - Front row, left to right: Hecarim (main tank) holding Gargoyle Stoneplate, Ionic Spark, Warmog's Armor; Fiddlesticks; Alistar; Ornn.
  - Second row, left to right: Diana.
  - Back row, left to right: Ezreal; LeBlanc; [new] Soraka.
  - Traits on: 2 Flora Fatalis, 5 Elderwood, 2 Defender, 2 Executioner, 2 Spellweaver, 2 Vanguard.

### Elderwood Kha'Zix (`da-18-khazix`, Level 7 reroll (3-cost carry))

- **Early** (level 5, around stage 2; 4 units): "Play Kobuko, Rek'Sai, Kha'Zix and Rengar while you save."
  - Front row, left to right: Kobuko (main tank); Rek'Sai.
  - Second row, left to right: Kha'Zix.
  - Third row, left to right: Rengar.
  - Traits on: 2 Rival, 2 Brawler.
- **Mid** (level 7, around stage 4; 7 units): "Add LeBlanc, Diana, Hecarim, Ezreal and Aphelios, then stay at level 7 and roll for 3-star Hecarim, Kha'Zix and Rengar." Sold since: 2.
  - Front row, left to right: [new] Hecarim 2-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Spirit Visage; [new] Diana.
  - Second row, left to right: Kha'Zix 2-star (carry) holding Hand of Justice, Rabadon's Deathcap, Edge of Night.
  - Third row, left to right: Rengar 2-star holding Edge of Night, Titan's Resolve, Guinsoo's Rageblade.
  - Back row, left to right: [new] Aphelios holding Last Whisper, Red Buff; [new] LeBlanc; [new] Ezreal.
  - Traits on: 2 Rival, 3 Elderwood, 2 Lunar, 2 Vanguard.
- **Late** (level 7, around stage 4; 7 units): "The finished board: Kha'Zix carries by jumping into the fight, protected by Hecarim."
  - Front row, left to right: Hecarim 3-star (main tank) holding Warmog's Armor, Gargoyle Stoneplate, Spirit Visage.
  - Second row, left to right: Kha'Zix 3-star (carry) holding Hand of Justice, Rabadon's Deathcap, Edge of Night.
  - Third row, left to right: Rengar 3-star holding Edge of Night, Titan's Resolve, Guinsoo's Rageblade; Diana.
  - Back row, left to right: Aphelios holding Last Whisper, Red Buff; LeBlanc; Ezreal.
  - Traits on: 2 Rival, 3 Elderwood, 2 Lunar, 2 Vanguard.
