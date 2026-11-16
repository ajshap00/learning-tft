# Positioning review: every board's formation intent

Rewritten 2026-11-16 after the engine (`lib/boards/positioning.ts`) gained formation intents: no single template, but a front shape, a carry spot and a back line for each board, read from its units or given in words by `data/sets/18/formation-intents.json` (`docs/rules/positioning.md`, "Formation intents"). Each board below is the layout the /boards page shows (carry side left, the default). "Left to right" is as the player sees their own board, enemy ahead. Every layout passes `checkLayout` and the lone/split/wall geometry checks in `tests/boards-positioning.test.ts`; the verdicts are judgment, not test results.

The verdict asks one question: would a strong player accept this as a starting position before scouting? "Question" marks a board where a strong player might well place something differently; the reason is given.

## Summary

- 42 boards and variants. Front shapes: 19 lone, 21 wall, 2 split. Why: 12 read from the item tank's ability (it pays off when hit), 1 tank carry, 2 range-1 carry splits, 20 default walls, 7 board intents (6 lone, 1 wall; one also spreads the back line).
- 22 boards changed formation; 20 kept their layout.
- **Accept: 36. Question: 6** (`da-18-azir`, `da-18-kayle-2`, `da-18-morgana`, `da-18-ahri-3`, `da-18-khazix`, `da-18-aphelios-4`).
- The owner's example is fixed: on Riftbeast Brambleback, Krug now stands alone in the middle of the front with the rest of the team behind him, instead of front-left with Taric and Sentinel beside him.

## How the research was done

- **Guide text through Roma.** One item per board in the owner's Roma list "TFT positioning research" (42 items, left in place), each asking Roma's Operator to read the composition's positioning on TFT Academy, MetaTFT and Mobalytics. All 42 replied (first pass). 34 gave at least one usable positioning fact in words (21 clear, 13 weak: only the main tank or "carry in the back row"); 8 gave none. No reply could read a positioning picture on any site; the facts are guide text, mostly Mobalytics. Several matched a close variant rather than the exact board.
- **Snapshot, read locally.** The pre-removal git history holds one site's competitive starting positions for 36 of the 42 boards. It was read with `git show` into a gitignored scratch folder to see each board's shape (lone tank, wall, split, corner pairs), never copied, and deleted afterwards. Six boards (`da-18-ezreal-2`, `da-18-morgana-2`, `da-18-zyra-2`, `da-18-tristana-2`, `da-18-aphelios-4`, `da-18-hecarim`) have no snapshot layout.
- **Live pages.** Not fetched directly this time; the Roma replies are the live reading.
- **Originality.** Each layout was compared with the snapshot in scratch only, and no board is a cell-for-cell copy; the numbers are not kept here. Where the two agree it is mostly corners and the middle of the front, which our rules reach on their own.
- **Review flags.** `reviewLayout` raises no flag on any of the 42 boards or the advanced quiz scenarios.

## What the research changed

- **The lone front is now a default shape.** Many competitive boards keep only the item tank in front, and guide text names it ("solo frontline Malphite", "solo-frontline Ornn", Rammus alone as the Sprykin rider, solo-front Sett with Gargoyle Stoneplate). Our version: the anchor alone on the middle hex, nobody touching it, the rest of the front line one row back off its sides. The snapshot often keeps the others two rows back; we keep them one row back, one step from the fight.
- **The general rule covers 13 of the 19 lone boards** from data (a tank carry; or the only item tank whose ability taunts, stores damage blocked, bursts a shield when broken, or gives mana when it falls low). Six more come from board intents, each reason naming the tank's items or ability (mostly Gargoyle Stoneplate, which grows with every enemy targeting the holder). That item is too common to be a rule on its own: it is also held by wall boards' tanks.
- **Split fronts for range-1 carries** with three front-line units or more (both Master Yi boards).
- **A step in for Ahri** (all three Ahri boards): her spell lands where the most enemies stand.
- **Not taken from the sources:** opponent-specific advice (Draven "in a line with the most enemies", Veigar opposite the enemy's main tank, Nidalee or Rengar on the weak side, Ahri on the enemy carry's side), augment-only formations (the Group Hug triangle clump), Taric's pairing (the Emerald trait's drag-to-pair, not a placement), Blackthorn sacrifices and Elderwood plant spots (not units on the board).

## Boards

### Riftbeast Brambleback (`da-brambleback18`)

Carry Brambleback; main tank Krug. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 3 (Krug, Taric, Sentinel).
- New formation: lone front: Krug alone in the middle, 6 units in the rows behind.
- Researched intent: Krug, the only item tank, alone in the middle of the front; the rest of the team stands back from him.
- Sources: Roma: Mobalytics (exact board), TFT Academy (variant); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: TFT Academy's "triangle clump with Brambleback in the center" only applies with the Group Hug augment, which is not in this board's augments, so it does not drive the default. Mobalytics' "pair Taric with Krug" is the Emerald trait's drag-to-pair, not a placement. The snapshot keeps Brambleback in a back corner and the other tanks two rows back; we keep Brambleback (a melee carry) in the second row, where it reaches the fight, and the second line one row back (one step from the fight).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Krug.
  - Second row: Brambleback, Taric, Sentinel, Elder Dragon, Gnar.
  - Third row: Murkwolf.
  - Back row: Pebbles.

**Accept.** Krug alone draws the first wave (his Kruglettes taunt when he dies); Brambleback starts on the left edge of the second row, one step from the fight.

### Vanguard Alune (`da-18-alune`)

Carry Alune; main tank Sentinel. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 5 (Fiddlesticks, Sentinel, Taric, Lillia, Rakan). Unchanged.
- New formation: a wall of 5 (Fiddlesticks, Sentinel, Taric, Lillia, Rakan).
- Researched intent: A full front line across the board, Alune in a back corner.
- Sources: Roma: Mobalytics (weak: Taric and Sentinel front), TFT Academy (variant); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot spreads the front across the whole width with gaps; we keep one contiguous wall (gaps let enemies walk through). Sentinel shares its tank items with no hit-reward ability, so no lone front.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Fiddlesticks, Sentinel, Taric, Lillia, Rakan.
  - Second row: Diana, Morgana.
  - Third row: empty.
  - Back row: Alune, Ivern.

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Master Yi (`da-18-masteryi-ad`)

Carry Master Yi; main tank Vi. Formation: split front, carry spot corner, back line by score (read from the units: a range-1 carry). `checkLayout`: ok.

- Old formation: front a wall of 4 (Yorick, Vi, Sett, Krug).
- New formation: split front: Vi on the carry's flank, Yorick, Krug, Sett on the far side.
- Researched intent: One tank in front of Master Yi's flank, the rest of the front on the far side.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None: the general split rule (range-1 carry) gives the snapshot's shape. Guides only say Yi needs frontline.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Vi, Yorick, Krug, Sett.
  - Second row: Master Yi.
  - Third row: empty.
  - Back row: Kog'Maw, Nidalee.

**Accept.** A strong player would take this as a starting position before scouting.

### Invoker Ahri (`da-18-ahri`)

Carry Ahri; main tank Sentinel. Formation: lone front, carry spot inner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 4 (Krug, Sentinel, Taric, Sett).
- New formation: lone front: Sentinel alone in the middle, 4 units in the rows behind.
- Researched intent: Sentinel alone in front; Ahri a step in from the corner, nearer the middle of the back row.
- Sources: Roma: Mobalytics (Ahri guides), TFT Academy; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Mobalytics puts Ahri near the middle of the back row on the enemy carry's side (an opponent-specific choice we leave to scouting); the snapshot stacks the tanks behind Sentinel, we put them off its sides so a spell aimed at Sentinel misses them. Board intent (front: lone), since Sentinel's ability alone does not meet the hit-reward rule.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel.
  - Second row: Krug, Taric, Sett, Morgana.
  - Third row: empty.
  - Back row: Ahri, Karma, Pebbles.

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Draven (`da-draven18`)

Carry Draven; main tank Maokai. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Alistar, Maokai, Taric, Amumu). Unchanged.
- New formation: a wall of 4 (Alistar, Maokai, Taric, Amumu).
- Researched intent: A full front wall, Draven in the corner with Ezreal beside him.
- Sources: Roma: Mobalytics (exact board: "pair Taric with Maokai"); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Taric's pairing is not a placement. No disagreement on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Alistar, Maokai, Taric, Amumu.
  - Second row: Kennen, Gnar.
  - Third row: empty.
  - Back row: Draven, Ezreal, Ivern.

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom Master Yi (`da-18-masteryi-ad-2`)

Carry Master Yi; main tank Vi. Formation: split front, carry spot corner, back line by score (read from the units: a range-1 carry). `checkLayout`: ok.

- Old formation: front a wall of 4 (Yorick, Vi, Krug, Sett).
- New formation: split front: Vi on the carry's flank, Yorick, Sett, Krug on the far side.
- Researched intent: Split front for Master Yi, Rengar leaping from the same flank.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None on the front. The snapshot keeps Master Yi a row deeper; our hard rule keeps a melee carry in the second row.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Vi, Yorick, Sett, Krug.
  - Second row: Master Yi.
  - Third row: Rengar.
  - Back row: Nidalee.

**Accept.** A strong player would take this as a starting position before scouting.

### Riftbeast Draven (`da-draven18-2`)

Carry Draven; main tank Maokai. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Amumu, Maokai, Sentinel, Taric). Unchanged.
- New formation: a wall of 4 (Amumu, Maokai, Sentinel, Taric).
- Researched intent: A full front wall; Draven in the corner.
- Sources: Roma: Mobalytics (Draven "in a line with the most enemies", opponent-specific); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The Draven line tip depends on the enemy board, so it stays out of the default.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Maokai, Sentinel, Taric.
  - Second row: Elder Dragon, Kennen.
  - Third row: empty.
  - Back row: Draven, Ivern.

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Mama Beak (`da-crimsonraptor18`)

Carry Mama Beak; main tank Hecarim. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Alistar, Hecarim, Krug, Sentinel). Unchanged.
- New formation: a wall of 4 (Alistar, Hecarim, Krug, Sentinel).
- Researched intent: A front wall of four tanks; Mama Beak in the corner, a support in the far corner.
- Sources: Roma: TFT Academy, Mobalytics (tank order only); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Two tanks hold items (Hecarim, Krug), so no lone front. No disagreement.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Alistar, Hecarim, Krug, Sentinel.
  - Second row: empty.
  - Third row: empty.
  - Back row: Mama Beak, Xayah, Zyra.

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom and Brawler Ahri (`da-18-ahri-2`)

Carry Ahri; main tank Sett. Formation: wall, carry spot inner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 6 (Fiddlesticks, Sett, Lillia, Taric, Rakan, Yorick).
- New formation: a wall of 6 (Fiddlesticks, Sett, Lillia, Taric, Rakan, Yorick).
- Researched intent: Six tanks in one wall; Zyra in the back corner with Ahri a step in beside her.
- Sources: Roma: Mobalytics ("Zyra in the corner on the same side as Ahri", Ahri near the middle); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Agrees with both sources on the back line. Lillia holds a defensive item too, so no lone front.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Fiddlesticks, Sett, Lillia, Taric, Rakan, Yorick.
  - Second row: Gnar.
  - Third row: empty.
  - Back row: Zyra, Ahri.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Karma (`da-karma18`)

Carry Karma; main tank Sejuani. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sejuani, Leona, Yorick).
- New formation: lone front: Sejuani alone in the middle, 2 units in the rows behind.
- Researched intent: Sejuani, the item tank, alone in front; Leona and Yorick a row back.
- Sources: Roma: TFT Academy (weak: Yorick tanks until Sejuani 2); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Board intent (front: lone), from Sejuani's two Gargoyle Stoneplates. The snapshot puts the other tanks two rows back; we keep them one row back.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sejuani.
  - Second row: Leona, Yorick.
  - Third row: empty.
  - Back row: Karma, Yunara, Kayle, LeBlanc, Azir.

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Aphelios (`da-18-aphelios`)

Carry Aphelios; main tank Hecarim. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Ornn, Hecarim, Lillia, Alistar). Unchanged.
- New formation: a wall of 4 (Ornn, Hecarim, Lillia, Alistar).
- Researched intent: A front wall; Aphelios in the corner with Ezreal beside him.
- Sources: Roma: Mobalytics (variant: Lillia main tank, Ezreal duo carry); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Agrees on the duo carry. No disagreement on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn, Hecarim, Lillia, Alistar.
  - Second row: Diana, Gnar.
  - Third row: empty.
  - Back row: Aphelios, Ezreal, Xayah.

**Accept.** A strong player would take this as a starting position before scouting.

### Invoker Teemo (`da-18-teemo`)

Carry Teemo; main tank Alistar. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 4 (Kobuko, Alistar, Sentinel, Hecarim).
- New formation: lone front: Alistar alone in the middle, 4 units in the rows behind.
- Researched intent: Alistar alone in front; the other tanks a row back; Teemo in the corner with LeBlanc beside him.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Board intent (front: lone), from Alistar's two Gargoyle Stoneplates. The snapshot stacks the tanks straight behind him; we set them off his sides.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Alistar.
  - Second row: Kobuko, Sentinel, Hecarim, Morgana.
  - Third row: empty.
  - Back row: Teemo, LeBlanc, Veigar.

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Sivir (`da-18-sivir`)

Carry Sivir; main tank Amumu. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 5 (Shen, Amumu, Lillia, Sentinel, Rakan). Unchanged.
- New formation: a wall of 5 (Shen, Amumu, Lillia, Sentinel, Rakan).
- Researched intent: A full front wall; Sivir in the corner.
- Sources: Roma: MetaTFT (Sivir in the back row), TFT Academy (frontline flexible); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot keeps Kog'Maw beside Sivir; the score sends the unitemized Kog'Maw to the far corner instead (no reason of its own to stand beside her).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Shen, Amumu, Lillia, Sentinel, Rakan.
  - Second row: Nidalee.
  - Third row: empty.
  - Back row: Sivir, Kog'Maw.

**Accept.** A strong player would take this as a starting position before scouting.

### Sprykin Azir (`da-18-azir`)

Carry Azir; main tank Rammus. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 2 (Rammus, Fiddlesticks).
- New formation: lone front: Rammus alone in the middle, 1 units in the rows behind.
- Researched intent: Rammus alone in front (he taunts); the back line across the back row.
- Sources: Roma: Mobalytics (Rammus main tank and Sprykin rider; Blackthorn sacrifice); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot spreads the back row with gaps; with five ranged units we keep three side by side (two back rows cannot fit five with gaps without moving casters out of range). The Blackthorn hex is a sacrifice before combat, not a board spot.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus.
  - Second row: Fiddlesticks.
  - Third row: empty.
  - Back row: Azir, Zyra, Veigar, Teemo, Soraka.

**Question.** Azir, Zyra and Veigar stand side by side in the back row; one blast can reach all three.

### Vanguard Elise (`da-18-elise`)

Carry Elise; main tank Sentinel. Formation: lone front, carry spot corner, back line by score (read from the units: the carry is a tank). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sentinel, Hecarim, Diana).
- New formation: lone front: Elise alone in the middle, 5 units in the rows behind.
- Researched intent: Elise, the tank carry, alone in front; the other tanks a row back.
- Sources: Roma: Mobalytics (Elise a "front-row, melee tank"); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None: all sources and the tank-carry rule agree.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Elise.
  - Second row: Morgana, Sentinel, Hecarim, Diana.
  - Third row: Alune.
  - Back row: Cassiopeia.

**Accept.** A strong player would take this as a starting position before scouting.

### Spellweaver Veigar (`da-18-veigar`)

Carry Veigar; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 4 (Fiddlesticks, Ornn, Alistar, Rek'Sai).
- New formation: lone front: Ornn alone in the middle, 3 units in the rows behind.
- Researched intent: Ornn alone in front (he stores damage blocked); the others a row back; Veigar in the corner with LeBlanc beside him.
- Sources: Roma: Mobalytics (exact board: Ornn the tank; Veigar opposite the enemy's main tank, opponent-specific); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The opponent-specific side choice stays out of the default.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: Fiddlesticks, Alistar, Rek'Sai.
  - Third row: empty.
  - Back row: Veigar, LeBlanc, Cassiopeia.

**Accept.** A strong player would take this as a starting position before scouting.

### Adaptor Aphelios (`da-18-aphelios-2`)

Carry Aphelios; main tank Amumu. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 3 (Amumu, Sentinel, Vi). Unchanged.
- New formation: a wall of 3 (Amumu, Sentinel, Vi).
- Researched intent: A front wall; Aphelios in the corner with Kog'Maw beside him; Nidalee on the carry's flank.
- Sources: Roma: TFT Academy (Nidalee on the weak side, opponent-specific), Mobalytics (Amumu and Kog'Maw on Aphelios's side); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Agrees with Mobalytics on Kog'Maw. The weak-side Nidalee is opponent-specific.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Amumu, Sentinel, Vi.
  - Second row: Nidalee, Diana.
  - Third row: empty.
  - Back row: Aphelios, Kog'Maw, Varus.

**Accept.** A strong player would take this as a starting position before scouting.

### Juggernaut and Primal Zyra (`da-18-zyra`)

Carry Zyra; main tank Amumu. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 6 (Scuttlecrab, Amumu, Maokai, Vi, Rakan, Yorick). Unchanged.
- New formation: a wall of 6 (Scuttlecrab, Amumu, Maokai, Vi, Rakan, Yorick).
- Researched intent: Six tanks in one wall; Zyra in the corner with Nidalee beside her.
- Sources: Roma: TFT Academy, Mobalytics (Juggernaut frontline in front of Zyra); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Amumu is the only item tank but his ability does not reward hits, so the wall stays, as all sources show.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Scuttlecrab, Amumu, Maokai, Vi, Rakan, Yorick.
  - Second row: empty.
  - Third row: empty.
  - Back row: Zyra, Nidalee, Ivern.

**Accept.** A strong player would take this as a starting position before scouting.

### Summoner Malphite (`da-18-malphite`)

Carry Zyra; main tank Malphite. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 4 (Yorick, Malphite, Amumu, Fiddlesticks).
- New formation: lone front: Malphite alone in the middle, 4 units in the rows behind.
- Researched intent: Malphite alone in front (his shield bursts when broken); Zyra carries from the corner.
- Sources: Roma: Mobalytics ("Solo Frontline Malphite"); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None: all sources and the hit-reward rule agree. Malphite holds tank items here, so the damage items' holder (Zyra) is the carry.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite.
  - Second row: Yorick, Amumu, Fiddlesticks, Kennen.
  - Third row: empty.
  - Back row: Zyra, Soraka, Azir.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Akali (`da-18-akali-ad`)

Carry Akali; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 3 (Ornn, Leona, Sejuani).
- New formation: lone front: Ornn alone in the middle, 4 units in the rows behind.
- Researched intent: Ornn alone in the middle; Leona and Sejuani a row back off his sides; Akali on the left edge of the second row, beside Leona.
- Sources: Roma: Mobalytics (Ornn "toward the center of the frontline", Leona and Sejuani beside him); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Mobalytics stands Leona and Sejuani beside Ornn in the front row; the snapshot keeps them back. Settled by Ornn's ability (he stores damage blocked toward an Artifact, so he wants the hits to himself): lone, with the two close behind.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: Akali, Leona, Sejuani, Camille.
  - Third row: empty.
  - Back row: Varus, Kayle.

**Accept.** A strong player would take this as a starting position before scouting.

### Riftbeast Sivir (`da-18-sivir-2`)

Carry Sivir; main tank Malphite. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 4 (Rek'Sai, Malphite, Sentinel, Krug).
- New formation: lone front: Malphite alone in the middle, 4 units in the rows behind.
- Researched intent: Malphite alone in front; the other front-line units a row back; Sivir in the corner.
- Sources: Roma: TFT Academy, Mobalytics (Malphite and Riftbeasts in the frontline; Krug on the Blackthorn hex); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Mobalytics lists Riftbeasts in the frontline too; Malphite's shield-break rule and the snapshot put them a row back. The Blackthorn sacrifice is not a board spot.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite.
  - Second row: Rek'Sai, Sentinel, Krug, Nidalee.
  - Third row: empty.
  - Back row: Sivir, Cinderling, Kog'Maw.

**Accept.** A strong player would take this as a starting position before scouting.

### Juggernaut Ashe (`da-18-ashe`)

Carry Ashe; main tank Amumu. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 5 (Vi, Amumu, Taric, Maokai, Rakan). Unchanged.
- New formation: a wall of 5 (Vi, Amumu, Taric, Maokai, Rakan).
- Researched intent: A front wall of five; Ashe in the corner with Sivir beside her.
- Sources: Roma: MetaTFT (Ashe back row), Mobalytics (strong frontline); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: No disagreement.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Vi, Amumu, Taric, Maokai, Rakan.
  - Second row: empty.
  - Third row: empty.
  - Back row: Ashe, Sivir, Ivern.

**Accept.** A strong player would take this as a starting position before scouting.

### Executioner Ezreal (`da-18-ezreal`)

Carry Ezreal; main tank Sett. Formation: wall, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 4 (Ornn, Sett, Fiddlesticks, Alistar). Unchanged.
- New formation: a wall of 4 (Ornn, Sett, Fiddlesticks, Alistar).
- Researched intent: A front wall of four with Sett and Ornn side by side; Ezreal in the corner with Ahri beside him.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Our hit-reward rule alone would stand Sett alone; board intent (front: wall) because Ornn also wants the hits. Matches the snapshot.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn, Sett, Fiddlesticks, Alistar.
  - Second row: empty.
  - Third row: empty.
  - Back row: Ezreal, Ahri, Yunara, Soraka.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae and Sprykin Tristana (`da-18-tristana`)

Carry Tristana; main tank Rammus. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 5 (Kobuko, Rammus, Vi, Lillia, Rakan).
- New formation: lone front: Rammus alone in the middle, 4 units in the rows behind.
- Researched intent: Rammus alone in front (he taunts); the other tanks a row back; Tristana in the corner with Sivir beside her.
- Sources: Roma: TFT Academy (Rammus tanks, Vi alternative), Mobalytics (Rammus alone as rider); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None on the front. The snapshot stacks the others in a column; we set them off his sides.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus.
  - Second row: Kobuko, Vi, Lillia, Rakan.
  - Third row: empty.
  - Back row: Tristana, Sivir.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar and Elderwood Kayle (`da-18-kayle`)

Carry Kayle; main tank Ornn. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 5 (Rakan, Ornn, Sejuani, Leona, Hecarim).
- New formation: lone front: Ornn alone in the middle, 4 units in the rows behind.
- Researched intent: Ornn alone in front; four tanks a row back; Kayle in the corner with Xayah beside her.
- Sources: Roma: Mobalytics ("solo-frontline Ornn"); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None on the front. The snapshot stacks the tanks behind Ornn; we set them off his sides.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn.
  - Second row: Rakan, Sejuani, Leona, Hecarim.
  - Third row: empty.
  - Back row: Kayle, Xayah.

**Accept.** A strong player would take this as a starting position before scouting.

### Defender Cassiopeia (`da-18-cassiopeia`)

Carry Cassiopeia; main tank Rammus. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 6 (Ornn, Rammus, Fiddlesticks, Lillia, Shen, Leona). Unchanged.
- New formation: a wall of 6 (Ornn, Rammus, Fiddlesticks, Lillia, Shen, Leona).
- Researched intent: Six tanks in one wall; Cassiopeia alone in the corner.
- Sources: Roma: Mobalytics (Cassiopeia behind the Defender frontline); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: No disagreement.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn, Rammus, Fiddlesticks, Lillia, Shen, Leona.
  - Second row: empty.
  - Third row: empty.
  - Back row: Cassiopeia.

**Accept.** A strong player would take this as a starting position before scouting.

### Juggernaut Caitlyn (`da-18-caitlyn`)

Carry Caitlyn; main tank Scuttlecrab. Formation: lone front, carry spot corner, back line spread (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 4 (Rakan, Scuttlecrab, Sejuani, Vi).
- New formation: lone front: Scuttlecrab alone in the middle, 3 units in the rows behind.
- Researched intent: Scuttlecrab alone in front; the others a row back; the back line with gaps.
- Sources: Roma: Mobalytics (Scuttlecrab main tank), MetaTFT (Caitlyn back row); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Board intent (front: lone, backline: spread). The snapshot packs the three ranged units together; we keep gaps so one blast cannot hit all three.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Scuttlecrab.
  - Second row: Rakan, Sejuani, Vi.
  - Third row: empty.
  - Back row: Caitlyn, Sivir, Tristana.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae Xayah (`da-18-xayah`)

Carry Xayah; main tank Rakan. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Leona, Rakan, Sejuani, Lillia). Unchanged.
- New formation: a wall of 4 (Leona, Rakan, Sejuani, Lillia).
- Researched intent: A front wall; Xayah in the corner with Kayle beside her.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: No disagreement.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Leona, Rakan, Sejuani, Lillia.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Xayah, Kayle, Tristana.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar and Inferno Kayle (`da-18-kayle-2`)

Carry Kayle; main tank Sejuani. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 4 (Amumu, Sejuani, Shen, Leona).
- New formation: lone front: Sejuani alone in the middle, 5 units in the rows behind.
- Researched intent: Sejuani alone in front; Leona, Shen and Amumu a row back.
- Sources: Roma: Mobalytics (Leona should take damage first); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Mobalytics wants Leona hit first (her armor bonus decays early); the snapshot and Sejuani's items (the tank items, a Gargoyle Stoneplate) favor Sejuani. Settled by the items: board intent (front: lone) with Sejuani.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sejuani.
  - Second row: Amumu, Shen, Leona, Diana.
  - Third row: Aphelios.
  - Back row: Kayle, Varus.

**Question.** Leona's starting armor fades over the first seconds, so a strong player might put her in front first. The items point to Sejuani.

### Blackthorn Warwick (`da-18-warwick`)

Carry Warwick; main tank Malphite. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 3 (Malphite, Krug, Rek'Sai).
- New formation: lone front: Malphite alone in the middle, 6 units in the rows behind.
- Researched intent: Malphite alone in front; Warwick on the left edge of the second row; the others a row back.
- Sources: Roma: TFT Academy and Mobalytics (both: Malphite alone up front); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot sets Murkwolf beside Malphite on the flank; both guide texts say Malphite stands alone, as our rule does.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Malphite.
  - Second row: Warwick, Krug, Rek'Sai, Akali, Brambleback.
  - Third row: Murkwolf.
  - Back row: Azir.

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom Ashe (`da-18-ashe-2`)

Carry Ashe; main tank Sett. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sett, Amumu, Yorick).
- New formation: lone front: Sett alone in the middle, 5 units in the rows behind.
- Researched intent: Sett alone in front (he gains mana when he falls low); the rest a row back; Ashe in the corner.
- Sources: Roma: Mobalytics (related board: "solo-front Sett"), MetaTFT (Ashe back row); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: None on the front.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett.
  - Second row: Elder Dragon, Amumu, Yorick, Gnar, Kennen.
  - Third row: empty.
  - Back row: Ashe, Cinderling.

**Accept.** A strong player would take this as a starting position before scouting.

### Vanguard Aphelios (`da-18-aphelios-3`)

Carry Aphelios; main tank Sentinel. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sentinel, Taric, Hecarim). Unchanged.
- New formation: a wall of 3 (Sentinel, Taric, Hecarim).
- Researched intent: A front wall of three; Aphelios in the corner, Zyra beside him.
- Sources: Roma: no usable positioning; git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot puts Mama Beak beside Aphelios; the score puts Zyra there (Lunar's adjacency bonus) and Mama Beak in the far corner.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Hecarim.
  - Second row: Diana, Brambleback.
  - Third row: empty.
  - Back row: Aphelios, Zyra, Mama Beak.

**Accept.** A strong player would take this as a starting position before scouting.

### Invoker Morgana (`da-18-morgana`)

Carry Morgana; main tank Sentinel. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sentinel, Taric, Hecarim). Unchanged.
- New formation: a wall of 3 (Sentinel, Taric, Hecarim).
- Researched intent: A front wall; Morgana (range 2) in the second row on the left edge.
- Sources: Roma: Mobalytics (exact board: pair Taric with Sentinel); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Taric's pairing is not a placement. No disagreement on shape.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Hecarim.
  - Second row: Morgana, Brambleback, Diana.
  - Third row: Alune.
  - Back row: Pebbles, Kog'Maw.

**Question.** Kog'Maw and Pebbles stand in the back row away from the corner; the left back corner stays empty.

### Elderwood Ezreal (`da-18-ezreal-2`)

Carry Ezreal; main tank Hecarim. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Ornn, Hecarim, Fiddlesticks, Alistar). Unchanged.
- New formation: a wall of 4 (Ornn, Hecarim, Fiddlesticks, Alistar).
- Researched intent: A front wall of four; Ezreal in the corner, Xayah in the far corner.
- Sources: Roma: Mobalytics (Elderwood plant spots; plants are not units); no snapshot layout.
- Disagreements and how they were settled: No source gives the units' shape; general rules only.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn, Hecarim, Fiddlesticks, Alistar.
  - Second row: Kennen.
  - Third row: empty.
  - Back row: Ezreal, LeBlanc, Soraka, Xayah.

**Accept.** A strong player would take this as a starting position before scouting.

### Vanguard Morgana (`da-18-morgana-2`)

Carry Morgana; main tank Sentinel. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sentinel, Taric, Elise). Unchanged.
- New formation: a wall of 3 (Sentinel, Taric, Elise).
- Researched intent: A front wall; Morgana in the second row on the left edge.
- Sources: Roma: no usable positioning; no snapshot layout.
- Disagreements and how they were settled: No source; general rules only.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sentinel, Taric, Elise.
  - Second row: Morgana, Diana, Elder Dragon.
  - Third row: Alune.
  - Back row: Cassiopeia.

**Accept.** A strong player would take this as a starting position before scouting.

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`)

Carry Ahri; main tank Sett. Formation: lone front, carry spot inner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 3 (Sett, Vi, Yorick).
- New formation: lone front: Sett alone in the middle, 3 units in the rows behind.
- Researched intent: Sett alone in front (mana when he falls low); Ahri a step in; Zyra in the far corner.
- Sources: Roma: Mobalytics (Sett solo front when holding Gargoyle Stoneplate; Ahri near the middle); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The snapshot spreads three tanks across the front; Mobalytics ties solo Sett to a Gargoyle Stoneplate he does not hold here. Settled by Sett's own ability (our hit-reward rule).
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sett.
  - Second row: Vi, Yorick, Gnar.
  - Third row: empty.
  - Back row: Ashe, Ahri, Karma, Sivir, Zyra.

**Question.** Without the Stoneplate, a strong player might keep Vi and Yorick in the front row with Sett.

### Juggernaut and Hunter Zyra (`da-18-zyra-2`)

Carry Zyra; main tank Maokai. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 6 (Scuttlecrab, Maokai, Amumu, Vi, Sejuani, Yorick). Unchanged.
- New formation: a wall of 6 (Scuttlecrab, Maokai, Amumu, Vi, Sejuani, Yorick).
- Researched intent: Six tanks in one wall; Zyra in the corner.
- Sources: Roma: TFT Academy, Mobalytics (Juggernaut frontline); no snapshot layout.
- Disagreements and how they were settled: Agrees with the guide text.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Scuttlecrab, Maokai, Amumu, Vi, Sejuani, Yorick.
  - Second row: empty.
  - Third row: empty.
  - Back row: Zyra, Ashe, Sivir.

**Accept.** A strong player would take this as a starting position before scouting.

### Sprykin Veigar (`da-18-veigar-2`)

Carry Veigar; main tank Rek'Sai. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 5 (Rammus, Rek'Sai, Kobuko, Sett, Fiddlesticks). Unchanged.
- New formation: a wall of 5 (Rammus, Rek'Sai, Kobuko, Sett, Fiddlesticks).
- Researched intent: A front wall; Veigar in the corner, Teemo in the far corner.
- Sources: Roma: Mobalytics (different lineup: spread against area damage; Veigar opposite the enemy main tank); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: The opponent-specific side choice stays out of the default.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus, Rek'Sai, Kobuko, Sett, Fiddlesticks.
  - Second row: Gnar.
  - Third row: empty.
  - Back row: Veigar, Teemo.

**Accept.** A strong player would take this as a starting position before scouting.

### Fae and Defender Tristana (`da-18-tristana-2`)

Carry Tristana; main tank Rammus. Formation: lone front, carry spot corner, back line by score (read from the units: the item tank's ability pays off when hit). `checkLayout`: ok.

- Old formation: front a wall of 4 (Rakan, Rammus, Lillia, Vi).
- New formation: lone front: Rammus alone in the middle, 4 units in the rows behind.
- Researched intent: Rammus alone in front; Rengar leaps from the left edge.
- Sources: Roma: Mobalytics (Rammus alone in front as rider), TFT Academy (Rengar on the enemy carry's side); no snapshot layout.
- Disagreements and how they were settled: Rengar's side is opponent-specific.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Rammus.
  - Second row: Rakan, Lillia, Vi.
  - Third row: Rengar.
  - Back row: Tristana, Sivir.

**Accept.** A strong player would take this as a starting position before scouting.

### Solar Aphelios (`da-18-aphelios-4`)

Carry Aphelios; main tank Maokai. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 5 (Sejuani, Maokai, Taric, Fiddlesticks, Leona). Unchanged.
- New formation: a wall of 5 (Sejuani, Maokai, Taric, Fiddlesticks, Leona).
- Researched intent: A front wall of five; Aphelios in the corner with Kayle and Alune beside him (Lunar).
- Sources: Roma: no usable positioning; no snapshot layout.
- Disagreements and how they were settled: No source; general rules only.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Sejuani, Maokai, Taric, Fiddlesticks, Leona.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Aphelios, Kayle, Alune.

**Question.** Aphelios, Kayle and Alune stand side by side for the Lunar bonus; one blast can hit all three.

### Elderwood Hecarim (`da-18-hecarim`)

Carry none; main tank Hecarim. Formation: wall, carry spot corner, back line by score (read from the units: default wall). `checkLayout`: ok.

- Old formation: front a wall of 4 (Ornn, Hecarim, Fiddlesticks, Alistar). Unchanged.
- New formation: a wall of 4 (Ornn, Hecarim, Fiddlesticks, Alistar).
- Researched intent: No carry; Hecarim leads a front wall.
- Sources: Roma: Mobalytics (Hecarim up front on the enemy carry's side); no snapshot layout.
- Disagreements and how they were settled: The enemy-carry side is opponent-specific.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Ornn, Hecarim, Fiddlesticks, Alistar.
  - Second row: Diana.
  - Third row: empty.
  - Back row: Ezreal, LeBlanc, Soraka.

**Accept.** A strong player would take this as a starting position before scouting.

### Elderwood Kha'Zix (`da-18-khazix`)

Carry Kha'Zix; main tank Hecarim. Formation: lone front, carry spot corner, back line by score (board intent (data/sets/18/formation-intents.json)). `checkLayout`: ok.

- Old formation: front a wall of 2 (Hecarim, Diana).
- New formation: lone front: Hecarim alone in the middle, 3 units in the rows behind.
- Researched intent: Hecarim alone in front; Kha'Zix and Rengar leap from the left edge.
- Sources: Roma: Mobalytics (Hecarim main tank, Diana toward the enemy carry); git snapshot (one site's starting position, read locally, shape only).
- Disagreements and how they were settled: Board intent (front: lone), from Hecarim's Gargoyle Stoneplate. Diana toward the enemy carry is opponent-specific.
- Rendered rows (left to right, as the player sees their board):
  - Front row: Hecarim.
  - Second row: Kha'Zix, Diana.
  - Third row: Rengar.
  - Back row: Aphelios, LeBlanc, Ezreal.

**Question.** Only Hecarim and Diana take hits early; the lineup has no more front-line units.
