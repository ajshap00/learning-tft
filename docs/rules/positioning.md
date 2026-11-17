# Positioning rules (one engine for the whole site)

Every board picture, guided build, lesson figure, practice board and quiz picture places its units with `lib/boards/positioning.ts`. That code follows this page. If a board needs a placement this page doesn't cover, add the idea here first, then the code, then a test on a made-up board.

The engine reads our own set data, plus, for some boards, a formation intent in words (`data/sets/<set>/formation-intents.json`, below): each unit's job, its attack range in hexes, its health, armor and magic resist, its star level, the items it holds (what their stats are for, and their text), its ability text, the text of its traits, whether it takes two team spaces, and, for a unit whose ability works differently by build, the build its items choose (see "Build profiles" below). No board, unit or position is written into the code, so a board nobody has shown before is placed the same way. No layout, coordinate or ordering from another site is stored anywhere, and no rule or test uses one (owner, 2026-11-16).

The site shows a **default** starting position, the same whoever the opponent is (owner, 2026-11-16):

- carries stand in the back-line spots that suit them (a ranged carry in a back corner, a melee carry in the second row right behind a tank, or, behind a lone tank, in the third row with the rest of the team; a board's intent may hold a melee carry back to the third row or the back corner on the carry side);
- the front line protects the carries simply by standing in front of them;
- the front line takes the shape the board's units ask for (one wall, one tank alone in front, or a split front: "Formation intents" below);
- a tank is never pulled back to stand beside a carry, and no unit is set beside the carry as a guard.

No opponent-specific move ("move a guard beside your carry against divers", "put a sturdy unit where jumpers land") appears in a formation, in the three build steps, in any generated reason or step line, or in the lessons' board guidance. Scouting and adapting are taught separately: the lessons keep the general idea (scout the next board, keep the carry away from the side its strength attacks, watch which unit gets hit first, then adjust), and the guided board says "This is a starting position. Watch which unit gets hit first, then adjust."

## The board and the mechanics behind every choice

- 4 rows of 7 hexes. Row 0 is the front (nearest the enemy), row 3 the back. Odd rows sit half a hex to the right. Distance is counted in hex steps on that grid (`hexDistance`): two hexes that touch are 1 apart.
- The two halves of the arena meet in front of row 0, so a unit in row `r` is `r + 1` steps from the nearest enemy front-line hex.
- Every unit stands on one hex. A unit that takes two team spaces still stands on one hex and counts 2 toward the level.

What the engine relies on:

1. **Units attack the nearest enemy.** Whoever stands nearest the enemy takes the first hits, so the sturdiest units stand in front.
2. **Range is counted in hexes.** A unit whose range reaches the enemy front from its starting hex attacks at once. A melee unit (range 1) in the second row walks one step; in the back rows it walks while the fight is decided. A range-2 unit hits from the second row but not from the back.
3. **Corners are the hardest hexes to reach.** A back corner is the farthest point from the enemy and has only three touching hexes, so fewer enemies and less splash can reach it.
4. **Splash and divers punish clumps.** Back-line units packed together can be hit by one blast or one jumper.
5. **Some effects depend on neighbors.** A trait or item that rewards "adjacent allies" only helps allies standing next to the holder, and an ally that carries the same bonus gains nothing more from it. "No adjacent allies" works only alone.
6. **Abilities say how a unit moves.** A unit that leaps to the farthest or weakest enemy crosses the board by itself; one that rushes into the nearest group fights where the crowd is.

## Step 1: read each unit

Each unit gets a part to play, read from its data:

- **Front line**: a tank, or a melee unit holding more defensive than damage items.
- **Fighter**: a melee unit, a unit whose range is 2 hexes or less, or a ranged unit whose job (from the role chart) belongs in the front rows. A unit whose data says melee is a fighter even if its job is marksman: range decides, because a melee unit in the back rows does nothing until enemies arrive. For a unit with build profiles, the chosen build's range and job are the ones read.
- **Leaper / rusher**: an assassin (or a melee fighter or specialist) whose ability leaps to the farthest, lowest-health or back-line enemy, or rushes into a group. Every assassin in the set must read as one of the two (a test checks this).
- **Back line**: every other ranged unit.

Then the damage dealers:

- **The carry**: the board's named carry when it holds damage items; otherwise the unit holding the most damage items (an item with both damage and defensive stats counts a half). Ties: star level, then cost, then the board's order. A unit holding more defensive than damage items is never the carry. A board with no damage-item holder has no carry; every other rule still applies.
- **Secondary carries**: other damage dealers holding two damage items or more, or one on a 3-star unit. They join the carry's build step ("Position and protect your carries"). A support whose help reaches allies anywhere is never a secondary carry, whatever it holds: it takes the far back corner.
- **Supports**: an ability sentence that shields or heals allies (help that only comes "on death" does not count). Help tied to allies near the caster ("nearby", "adjacent", "within 2 hexes") has a reach in hexes: the number the text gives, 1 for adjacent, otherwise 2. Help without such words reaches anywhere.
- **Position items**: items whose text works on enemies within some hexes, adjacent enemies, or while being hit pay off on a melee unit in the front row.

## Build profiles

Some units' abilities work differently by build. The set data marks this per unit (`builds` in `data/sets/<set>/set-details.json`, read by `scripts/lib/unit-builds.mjs` from the ability's per-build lines, each tagged with an attack damage or ability power icon in the fact site's tooltip; the bright line is the default). Each build has its ability line, and the range and role that line states (a line saying "Transform into a Melee ... Assassin" makes that build melee, range 1, an assassin); a build line that says nothing about range keeps the unit's own.

On a board, the unit's items choose the build (`lib/sets/builds` `buildFromItems`): the build whose stat (attack damage or ability power) more of its items give; an item giving both counts for both; a tie or no such items keeps the default. The engine then reads that build's range, job and ability line, and the unit's card, its recommended items, the items' "Best on" lines and the item quizzes use that build's items (`lookup.buildItems`: the items it holds in that build on the saved boards, most held first, then its recommended items that suit the build). No unit is named in code. An item whose text adds attack range ("Gain +1 Attack Range") adds to the range read, whatever the build.

Set 18 (patch 18.6): the five Adaptor units have profiles (Akali, Gromp, Kog'Maw, Master Yi, Nidalee). Only Nidalee's position changes with its build: built for attack damage it is a melee assassin (the line says so, range 1) and stands with the fighters; built for ability power it is ranged and stands in the back rows. What the data does not settle: its saved range is 1 in every source, and its ability-power range comes from an extra range of 4 in the fact site's numbers that names no form; the engine stores 4 (the lower reading; 4 and 5 place it the same, since the back row needs 4 to reach the enemy front). The live client was not checked.

## Formation intents

No single template fits every board (owner, 2026-11-16). Each board gets a **formation intent** first: the shape its front line takes, where a ranged carry starts, and how the back line is shared. The intent is words, never hexes; the steps below turn it into hexes by our own rules.

**Front shape**

| Shape | What it looks like | How the engine places it |
| --- | --- | --- |
| `wall` | The front line side by side in the front row. | The wall of Step 2 below (leaning to the carry side or centered, fighters in it or behind it, chosen by the score). |
| `lone` | One unit (the anchor) alone in the middle of the front row; the rest of the front line two rows back, behind it. | The anchor stands on the middle hex of the front row. No other unit stands in the front row or on a hex touching the anchor. The other front-line units take the third row, nearest the middle first, then the carry side, never beside a ranged carry; the second row only when the third is full. The other close-range units (fighters, rushers, melee secondary carries) also take the third row first, and so does a melee carry (on the carry side's edge or a hex or two in). |
| `split` | One tank in front of the carry's flank, the rest of the front line on the far side. | The main tank stands one hex in from the carry side's edge; the others fill the front row from the far edge inward. |

Why each shape (mechanics, not anyone's picture):

- **Lone.** Units attack the nearest enemy, and many abilities hit the target and whoever stands next to it. A tank standing alone in the middle is the nearest unit for most of the enemy team, so the opening attacks and spells land on it by itself. That is worth it when the tank gains from being hit (a taunt, damage blocked stored as power, a shield that bursts when it breaks, mana when it falls low, an item that grows with every enemy targeting it), or when the tank is the carry itself. The other front-line units wait two rows back, behind the anchor, and join fresh. Why two rows and not one: a second-row hex on the flank is nearer some enemies than the middle of the front row is, and tanks are more likely to be targeted (the set's tank role says so), so a tank waiting there would draw the opening hits the anchor is meant to take. From the third row, in the middle columns, the anchor is the nearest unit for every enemy, and the second line is still two or three steps from the fight. The same holds for fighters, rushers and a melee carry on a lone front (no tank stands in front of a second-row flank hex there), so they wait there too; a range-2 unit there walks one step before it hits, which is the price of keeping the enemy on the anchor.
- **Split.** A range-1 carry wins by reaching enemies. One tank opens its lane on the flank while the rest of the front holds the far side, so the crowd, and the enemy's area spells, form away from the carry.
- **Wall.** The default: every front-line unit takes hits at once and no one walks through a gap.
- **When a lone front is not worth it.** A tank whose ability rewards hits but who holds no item that grows with the enemies targeting it (a Gargoyle Stoneplate), on a board with few bodies to protect a wide back line, gains little from standing alone; a wall keeps every tank taking hits. That is a board's call, so it is written as a board intent, not a rule.

Read from the units (`formationOf` in the code), in this order:

1. A carry that is a tank leads from the front: `lone`, the carry is the anchor (reason code `FRONT_CARRY`).
2. The board's only item tank (the main tank holds two defensive items or more, and no other front-line unit holds any) whose ability pays off when it is hit: `lone`, that tank is the anchor (`FRONT_ANCHOR`; the second line is `SECOND_LINE`).
3. A carry with an attack range of 1 that neither leaps nor rushes, on a board with three front-line units or more: `split`.
4. Otherwise: `wall`.

A shape the board cannot form falls back to a wall (a lone front with no front-line unit, a split with fewer than three). A tank carry on a front that is not lone stands as a melee carry does, in the second row.

**Carry spot.** For a ranged carry: `corner` (the back corner, else the edge of the third row) or `inner` (one or two hexes in from the corner, in the back row). Read from the units: `inner` for a caster whose spell lands on the spot where the most enemies stand (from a step in, more of the board is within its reach), else `corner`.

For a melee carry, only a board's intent changes the spot (the default is the second row, behind the front line, or the third row behind a lone front): `held-back` (the third row on the carry side, the edge or a hex or two in) or `back-corner` (the back corner on the carry side). Why a board holds its melee carry back is written in its reason: for example an ability that only starts working after the first takedown (a leap at the next target, a burst of speed), or a blast that wants the enemy bunched on the front line before it arrives. The carry walks in later; the board accepts that for keeping it out of the opening attacks.

**Back line.** `corner-pair` (the carry with a partner beside it: a secondary carry, or a support whose help reaches it), `spread` (no back-line unit beside another where it can be avoided: nobody beside the carry, and the third row counts the same as the back row, so a gap there beats a crowded back row), or left to the score (the default). "Back-line unit" means a ranged unit that works from the back rows; a lone front's second line in the third row is not part of it.

**Board intents.** Where the general rules would build a different shape than a board wants, `data/sets/<set>/formation-intents.json` gives that board's intent: any of `front`, `carrySpot`, `backline`, plus a `reason` in our own words naming the mechanic (an ability, an item). It never holds a coordinate, row, column or ordering; a test checks the file is words only, and a file with any problem is not used.

**The owner's hand.** The owner is the authority on how a board looks (2026-11-16). Where the owner places a unit by hand, the board's entry gets `ownerMoves`: a `reason` that says "owner, <date>", and moves that each step one unit one hex in a direction on the picture as drawn (`left`, `right`, `up-left`, `up-right`, `down-left`, `down-right`; row 0, the front, is at the top), from its own spot or from the unit named in `of`. They are applied in order to the engine's best layout (`applyOwnerMoves`); each moved unit keeps its reason and build step, so the guided build highlights the same units, and a tie to a neighbor it no longer touches is dropped. Every spot word in the step lines (behind, beside, next to, a corner, a side, a row) is read from the final hexes, never from the reason, so a move never leaves a line that contradicts the picture: a lone front's second line is "behind it" only while one of them stands directly behind the anchor and the rest touch that line; a unit apart from it is placed by its own row, side and an ally it touches that is already shown at that step (tests/boards-positioning-text.test.ts checks every board and every single move a board accepts). A move onto a taken hex or off the board, or a result that breaks a hard rule, leaves the engine's layout and fails the tests. Directions, never coordinates, and never filled from a source. Pictures drawn from a saved board (the /boards page, lesson figures, board quizzes) use that board's intent; boards built only for practice, the guide's early board and the advanced quiz scenarios read it from their units.

**Steps before the anchor arrives.** A lesson's or guide's in-between board keeps every unit on its final hex, so a lone front's spot would stand empty until its anchor arrives. On those steps the final board's tank nearest the spot steps onto it (`holdLoneFront` in `lib/boards/example-steps.ts`), and units only on the early board keep off the anchor's neighbors; an early unit moves next to a kept unit whose trait or item rewards adjacent allies when that unit would otherwise stand alone.

## Step 2: build candidate formations

Every candidate places the units in the same order with the same rules; only these choices change (the list order is the tie-break order). A `lone` or `split` front fixes choices 1 and 2; the carry spot and back line choices are narrowed to what the intent names.

1. **Fighters in the wall or behind it.** The front line (sturdiest first: tanks before soakers, then defensive items, then sturdiness) forms one wall in the front row. Melee fighters that are not secondary carries either join that wall or stand just behind it.
2. **Where the wall starts.** The main tank and every unit holding defensive items go first. Leaning: the main tank one hex in from the carry side's edge (in front of the carry and also covering the middle), then toward the middle, then the edge, then the far half. Centered: the main tank in the middle, spreading toward the carry side first. Units holding no defensive items then extend the wall toward the far side, one hex past its far end each time (the carry side's edge only when the far side is full), so the wall stays unbroken, the units the enemy should hit first stand where the carry's attackers arrive, and the far side is held too. Lone and split fronts keep their own shapes.
3. **Where the carry stands.** A ranged carry: the back corner, one or two hexes in, or the third row at the edge. A melee carry: the second row at the edge or one or two hexes in (on a lone front, or with a `held-back` intent, the third row; with a `back-corner` intent, the back corner on the carry side). A leaping carry: the edge of the second or third row. A rushing carry: the second row near the middle.
4. **Who stands beside a ranged carry.** A secondary carry (both behind the same front line), a support whose help reaches nearby allies, or nobody (in that order). Only for a carry whose own trait or item rewards adjacent allies may any other back-line unit stand there, for that bonus. Nobody stands there as a guard, and a tank is never pulled back to stand there: the front line is what protects the carry.
5. **The far corner.** Whether a support whose help reaches allies anywhere takes the back corner on the far side (several: the one holding the fewest damage items). Its help needs it near nobody, and the corner keeps it casting longest. Nobody else is sent there to fill it: a damage dealer, with items or without, stays with the rest of the back line nearer the carry's side (it may still end up there when the back line spreads out and every other back-row hex would clump).

The rest is placed the same way in every candidate: secondary carries (melee ones touching the front line on the carry side; ranged ones in the back near the carry without clumping), near supports within reach of the carry, fighters touching the front line near the middle, leapers on the carry side's edge, rushers touching the front line near the middle, units that reward adjacent allies where the most allies really gain from it (in their own rows; a back-line unit stays in the back row beside an ally there, and the bonus never pulls it into the third row unless no back-row hex touches an ally), units that want no neighbors on the emptiest hex, then the rest of the back line spread out so no hex has a clump around it.

That is at most a few hundred candidates per board, all cheap to build.

## Step 3: score each candidate and keep the best

A candidate that breaks a hard rule (`checkLayout`, below) is dropped. The others are scored; the highest total wins, and a tie keeps the earlier candidate in the order above, so the same board always gives the same layout. Weights are whole numbers in `WEIGHTS` in the code.

| Factor | Weight | Why |
| --- | --- | --- |
| Front-row units, up to 3 | +10 each | The first hits land on them. Three bodies cover the carry side and the middle; more adds little, so a fourth tank never outweighs everything else. |
| Share of the front line's sturdiness in the front row | +5 × share | The sturdiest units should take the hits, not stand behind. |
| A front-line unit in the back rows | −15 each | It protects nobody there. (The engine never does this; the weight keeps it that way.) On a lone front only the back row counts: the third row is where the second line waits on purpose. |
| Main tank in front of the carry's side | +3 | Units heading for the carry meet it first. |
| Holes inside the front row | −2 each | Enemies walk through gaps. |
| Ranged carry's row | +3 per row | Further back is further from the enemy. |
| Hexes touching the ranged carry | −1 each | More open sides, more hexes enemies and splash can reach it from. This is why the corner usually wins and one hex in wins only when something else pays for it. |
| Melee carry touching the main tank / any front-row unit | +4 / +2 | Enemies reach the tank first while the carry hits. |
| Melee unit behind the second row | −4 per row | It walks while the fight is decided. On a lone front, counted from the back row only (the third row is the waiting row). |
| A ranged damage dealer whose range falls short of the enemy front | −2 per hex | It walks before it hits. |
| Near support within / out of reach of its target | +3 / −2 | Help that does not reach is wasted. |
| Allies that really gain from an adjacency bonus (up to 3) | +2 each | Counts only allies that do not carry the same bonus. |
| Unit that wants no neighbors but has one | −3 | Its bonus is off. |
| Back-line neighbors beyond one | −2 each | A clump one blast can hit (back-line units only: ranged units working from the back rows). |
| Secondary carry in the back row / within 2 hexes of the carry | +1 / +1 | Both stay behind the same front line. |
| Leaper on the carry side's edge; rusher touching the front line | +2 | The leap starts from the flank; the rush starts where the crowd forms. |
| Melee unit holding near-enemy items in the front row | +1 | Those items need enemies close. |

**What the score cannot measure** (and does not pretend to): the opponent's board, where cones and lines will land, exact ability numbers, how long each unit lives, and timing. The layout is a default; the lessons teach scouting and adjusting separately. Sturdiness is a rough measure (health grown by star level, raised by armor and magic resist, plus 600 per defensive item) used only to order units.

## Hard rules (`checkLayout`)

It runs on every board, example step, practice board and quiz picture (`tests/boards-positioning.test.ts`):

- every unit placed once, on one hex, on the board; no hex used twice;
- team spaces within the level (a two-space unit counts 2);
- the carry never in the front row (except a tank carry leading a lone front) and never on the far half (the middle column is allowed); a melee carry stands in the second row (on a lone front, the third row; when the board's intent holds it back, the row the intent names: the third row for `held-back`, the back row for `back-corner`);
- a lone front: the anchor is the only unit in the front row, and no unit touches it (the tests also check its second line stands in the third row, never beside a ranged carry);
- a ranged carry has no melee unit in a row behind it within one column;
- at least one tank in the front row when the board has a tank besides the carry (a tank carry leading a lone front counts);
- every unit whose trait or item rewards adjacent allies touches at least one ally;
- without a carry, the main tank is not on the far half.

## Review flags (`reviewLayout`)

Flags question a layout; they never reject one, because some are right for a board. The tests check that saved boards raise none of the first three; `docs/audits/positioning-review.md` says whether any flag is raised.

- `LINE_IN_BACK`, `MELEE_FAR`, `TANK_BY_CARRY`: a front-line unit in the back rows, a melee fighter behind the second row (on a lone front, in the back row; not a melee carry the board's intent holds back), a tank beside a ranged carry in the back.
- `THIN_FRONT`: two or fewer units in the front row while more units could hold it (not raised for a lone front, which is thin on purpose).
- `OUT_OF_RANGE`: the carry (or a secondary carry by 2 hexes or more) cannot reach the enemy front from its hex.
- `ADJACENCY_UNUSED`: no neighbor gains from a unit's adjacency bonus.
- `SUPPORT_OUT_OF_REACH`: a near support's help does not reach the carry.
- `LEAPER_INSIDE`: a leaper more than one hex from the carry side's edge.
- `BACK_CLUMP`: a back-line unit with three or more back-line neighbors.

## Unit profiles (flags only)

`data/sets/<set>/unit-profiles.json` says, per unit, where it tends to stand when it is **not** the board's carry, generalised from many strong boards of the patch (2026-11-16). Zone words only: rows (front, second, third, back), sides relative to the carry (carry, middle, far), an edge column, the far back corner. Never a hex, a row number or a column; `tests/no-imported-positions.test.ts` and `validateProfiles` keep it that way.

- `preferred`: where it stands on most of those boards. A placement outside it is a soft flag.
- `allowed`: every zone it stands in on more than 15% of those boards. A placement outside it is a strong flag.
- `confidence` (high, medium, low), `evidence` (the counts, in words), and an optional `why` in our own words from the unit's ability.
- `byBuild`: a preferred zone per build for a unit whose ability works differently by build (its items choose the build, as in "Build profiles").
- A unit seen on fewer than 5 boards as a non-carry gets no entry: a profile from one to four boards would be a copy of those boards.

Profiles **never move a unit**. The engine places every unit by the rules above; `checkProfiles` in `lib/boards/profiles.ts` only lists placements outside a profile, so drift after a patch or an engine change is visible. `tests/boards-profiles.test.ts` runs it over every saved board and prints the flags (run it with `--reporter=verbose` to read them); it never fails on a flag. Many flags on lone fronts are expected: that shape keeps its second line in the third row on purpose. The file is listed by `npm run review-content` with the other board data.

## Tie-breaks (so the same board always gives the same layout)

- Candidates are tried in the fixed order of Step 2; a later candidate must score strictly higher to win.
- Within one placement step, units go in the board's order, except the front wall (sturdiest first) and the cover choices (best first).
- Between equally good hexes: the row the rule names first, then the hex nearer the carry side.
- A layout for the right side is the same rules with the carry side swapped.

## The guided build's three steps

1. **Build the frontline**: the units the engine put in the front wall, or a lone front's anchor and its second line (two rows back, behind it).
2. **Position and protect your carries**: the carry, any secondary carries, and a secondary carry or support placed beside the carry (never a guard).
3. **Position the remaining units to maximize the composition**: everyone else.

The highlighted units in each step are exactly the engine's picks (reason codes in `STEP_OF`), and each step's line is worded from those picks (`lib/boards/positioning-text.ts`).

## Left out on purpose

- **Pulling a tank back beside the carry, or setting any unit beside it as a guard.** It weakens the front for marginal protection, and it is an answer to particular opponents (divers, jumpers), not a default. A secondary carry, a support whose help reaches it, or nobody stands beside the carry.
- **Any opponent-specific adjustment.** Moving a guard beside the carry against divers, putting a sturdy unit where jumpers land, swapping sides for one opponent: all of these depend on a board the starting position cannot know. The lessons teach scouting and adapting on their own.
- **Placing by ability shape (cones, lines).** Where a cone or line lands depends on the enemy's layout, which a starting position cannot know.
- **Range 3 means the third row.** A range-3 unit in the back row walks one step before it hits. That costs little, and the back row keeps it safer, so the score charges only a small penalty.

## Where the ideas come from

The mechanics above are general TFT knowledge. The formation intents (2026-11-16) were developed by studying how competitive guides (TFT Academy, MetaTFT, Mobalytics) position each saved board. Two passes:

- First pass: guide text read through the owner's research workspace, and one site's competitive starting positions from the pre-removal git history, read for shape.
- Second pass (same day): that site's current-patch (18.6) starting positions, saved on disk by the earlier import, were read for shape on the 36 boards they match exactly and 2 close variants. They are the only formation examples inspected: the other two sites' saved data has no positions, and their pages could not be read without working around blocks. Two shapes recurred across many boards and were checked against our own mechanics before anything changed: a lone front's other tanks standing well behind the anchor rather than beside it, and wide back lines left with gaps. Board-level disagreements were settled board by board.

From that study came the shape vocabulary and the reasons in our own words; the rules above, not the sources, decide every hex. Nothing from those sources is stored as a layout, coordinate or ordering, and no rule or test uses one. `docs/audits/positioning-review.md` lists, board by board, what the sources showed, what we decided, the evidence level, and where we disagree.
