# Positioning rules (one rule set for the whole site)

Every board picture, guided build, lesson figure, practice board and quiz picture places its units with `lib/boards/positioning.ts`, and that code follows this page. If a board needs a placement this page doesn't cover, add the rule here first, then the code, then a test on a made-up board.

The rules are general. They read only our own set data: each unit's role (job), attack range, ability text, the items it holds (what their stats are for, and their text), the text of its traits, and whether it takes two team spaces. No board, unit or position is written into the rules, so a board nobody has shown before is placed the same way.

The lessons teach the same ideas in plain words (quick-start "Positioning", next-steps "Unit roles" and "Frontline or backline", decisions "Contested boards" and "Late game"). The site shows a starting position: the lessons tell the player to adjust it for each opponent.

## The board

- 4 rows of 7 hexes. Row 0 is the front (nearest the enemy), row 3 the back. Rows 0 and 1 are the "front rows"; rows 2 and 3 the "back rows".
- Odd rows sit half a hex to the right, so two hexes touch when they are side by side in a row, or in the next row at the same column or the column toward the shift.
- Every unit stands on one hex. A unit that takes two team spaces still stands on one hex and counts as 2 toward the level.

## Why units stand where they do (the mechanics)

1. **Units attack the nearest enemy.** Whoever stands nearest the enemy takes the first hits, so the toughest units stand in front and the fragile damage dealers behind them.
2. **Range decides how far back a unit can work.** Melee units must walk up to hit, so they start near the front. Ranged units hit from where they stand, so they lose nothing by starting at the back.
3. **Corners are the hardest hexes to reach.** A back corner is the farthest point from the enemy front line, and only one side of it is open.
4. **Enemy damage often hits an area or the units next to its target.** Back-line units packed together can all be hit at once; spread out, one blast or one diver reaches fewer of them.
5. **Some effects depend on neighbors.** A trait or item that rewards "adjacent allies" only works if the unit stands touching them; a "no adjacent allies" effect only if it stands alone.
6. **Abilities say how a unit moves.** A unit that leaps to the farthest or weakest enemy will cross the board by itself; one that rushes into the nearest group fights where the crowd is.

## The rules

Each rule names the reason code the guided build shows ("Build it in 3 steps" groups units by code: front line, then the carry and its cover, then the rest).

### R1. Pick the carry and the carry side

- The carry is the board's named carry when it holds damage items; otherwise the unit holding the most damage items (an item with both damage and defensive stats counts a half). Ties: higher star level, then higher cost, then the order the board lists its units.
- A unit holding more defensive than damage items is not a carry. A board where no unit holds a damage item has no carry; every other rule still applies.
- Every layout has one carry side: left, unless a lesson or quiz asks for the right because of the matchup it describes. The layout is never centered.
- Why: the carry is the unit the enemy most needs to kill (mechanic 1), so the whole layout is built around keeping it alive.

### R2. Rows by job, then by range

- Tanks: front row (`FRONT_TANK`).
- Melee units holding more defensive than damage items: front row, behind the tanks in priority (`FRONT_SOAK`).
- Fighters, and melee units with no clear job: second row, so the tanks take the first hit (`SECOND_FIGHTER`).
- Marksmen and casters, and ranged units with no clear job: back rows (`BACK_RANGED`). A ranged unit with a short range (3 hexes) still starts at the back: it can work from there, and the back is safer.
- Specialists: by their ability. One whose ability leaps or rushes in fights up close (second row); otherwise by range.
- A row that is full spills into the next row back (never the front row for the carry).
- Why: mechanics 1 and 2.

### R3. A ranged carry takes the back corner of the carry side (`CARRY_BACK_SIDE`)

- Back row, edge hex on the carry side.
- Why: mechanic 3. It also leaves the carry far from where the front lines meet.

### R4. The carry keeps a neighbor (`PROTECT_CARRY`)

- One unit stands touching the carry, in its row. First choice: a back-line unit holding defensive items; then a fighter; then a tank the front line can spare (only when three or more front-line units are left, so two still hold the front, and never the main tank). With none of those, the back-line unit with the most defensive items, health and cost stands there, and the guided build does not call it sturdy.
- A support whose help reaches allies anywhere (R8) is picked only when no other unit can stand there; otherwise it goes to the far corner.
- Why: a carry alone in a corner has nothing to slow a unit that jumps or walks onto it (decisions lesson "Contested boards"). A sturdy neighbor takes some of those hits.

### R5. The front line starts in front of the carry's side and grows across the middle

- The main tank is the sturdiest tank (most defensive items, then health, then cost). It stands in the front row one hex in from the carry side's edge.
- The other front-line units fill the front row from the main tank toward the middle. Once the line reaches the middle hex, the carry side's edge hex comes next, then the far half.
- Why: the main tank stands between the enemy and the carry's side, so units heading for the carry meet it first (decisions lesson: "put your main tank in its path"). It stands one hex in, not on the edge, so it also covers the middle; a line that reaches across the middle keeps enemy units on the far side busy instead of letting them walk around it.

### R6. A melee carry stands in the second row, touching the main tank (`SECOND_MELEE_CARRY`)

- Second row, on the carry side, touching the main tank; ties toward the carry side's edge.
- Why: it must reach enemies to deal damage (mechanic 2), but should not be the first unit hit. With the main tank right beside it, enemies reach the tank first (quick-start lesson).

### R7. Divers stand by their ability (`ASSASSIN_BY_ABILITY` for assassins, `DIVER_BY_ABILITY` for a melee fighter that leaps)

- Read the ability. A leap to the farthest, lowest-health or back-line enemy: the second row, at the carry side's edge (the third row if that is full). A rush or leap into a group of enemies: the second row, touching the front line, near the middle.
- A carry that dives: the same reading (a leaper toward the carry side's edge, touching the main tank if it can; a rusher touching the front line on the carry side of the middle).
- There is no fixed spot for assassins: the lessons say to read the ability, and every assassin in the set must resolve to a leap or a rush (a test checks this).
- Why: mechanic 6. Divers fill their mana by attacking, so both start in the second row, close enough to start hitting soon. A leaper's jump carries it across the board by itself, so it does not need the middle: at the carry side's edge it stays clear of the middle where the first blows land and stands by the corner enemy divers aim for. A rusher wants to be where the crowd forms, which is the middle of the front.

### R8. Supports by how far their help reaches

- A support is a unit whose ability shields or heals allies. Read the sentence that does it.
- Help that names allies near the caster ("allies nearby", "adjacent allies", "allies within 2 hexes"): it stands touching the carry, in its own rows (`SUPPORT_NEAR_CARRY`). With no carry, it stands in its rows on the layout's side.
- Help that reaches allies anywhere: the far back corner (`BACK_FAR_CORNER`) behind a ranged carry in the back row; otherwise with the back line.
- Why: a nearby effect is wasted away from the carry (mechanic 5). An effect that reaches anywhere loses nothing from distance, and the far corner keeps the support alive longest (mechanic 3) while spreading the back line (mechanic 4).

### R9. Position effects from traits and items (`POSITION_EFFECT`)

- A unit whose trait or item text rewards adjacent allies stays in the rows its job asks for (R2, without the spill-over row). In those rows it stands touching the carry if a free hex does; otherwise where it touches the most allies already placed (ties: nearer the middle, then the carry side).
- A unit whose trait or item text rewards having no adjacent allies stands on a free hex with the fewest neighbors (ties: nearer the middle). A front-line unit with that wish still holds the front first.
- Why: mechanic 5. The unit's job still comes first: a melee unit dragged into the back row to touch the carry would stop doing its job, so it shares its bonus with the front line instead.

### R10. Spread the back line: one unit takes the far back corner (`BACK_FAR_CORNER`)

- Behind a ranged carry in the back row, when two or more ordinary back-line units are left after the carry and its neighbor, the one holding the fewest damage items (ties: the last listed) takes the back corner on the far side. A support placed there by R8 fills this spot instead.
- The rest of the back line fills from the carry side inward (`BACK_RANGED`), touching the carry first.
- Why: mechanics 3 and 4. One blast or one diver can no longer reach every back-line unit, and the far corner is as hard to reach as the carry's. The unit that goes is the one the team can best spare; the stronger damage dealers stay by the carry.

### R11. Anything left (`FILL`)

- A unit no rule above places stands in its job's rows, nearest the middle.

## When rules conflict

Higher in this list wins:

1. **Legal board.** Every unit on one hex, no hex shared, team spaces (a two-space unit counts 2) within the level.
2. **Protect the carry (R3, R4, R6).** The carry is never in the front row; a ranged carry never has a melee unit behind it.
3. **A front line exists (R5).** When the board has a tank besides the carry, at least one tank stands in the front row.
4. **Each unit's job and range (R2, R7).** A rule below never moves a melee unit into the back rows or a ranged one into the front rows just to satisfy itself.
5. **Position effects (R8, R9)**, within the unit's own rows.
6. **Spread the back line (R10).**
7. **Leaning to the carry side (R5).**

## Tie-breaks (so the same board always gives the same layout)

- Units are placed in a fixed order: front line, then the carry and its neighbor, then supports and position effects, then fighters, then divers, then units that want to be alone, then the far corner, then the rest of the back line, then anything left.
- Within one step, units go in the order the board lists them, except the front line, which goes sturdiest first (tanks before soakers).
- Between equally good hexes: the row the rule names first, then the lower column on the left side (the mirror on the right).
- Mirroring: a layout for the right side is the same rules with the edges swapped.

## What `checkLayout` checks

It runs on every board, example step, practice board and quiz picture (`tests/boards-positioning.test.ts`):

- every unit placed once, on one hex, on the board; no hex used twice;
- team spaces within the level (a two-space unit counts 2);
- the carry is never in the front row, stands on the carry side, and a melee carry stands in the second row;
- a ranged carry has no melee unit in a row behind it within one column;
- at least one tank in the front row when the board has a tank besides the carry;
- every unit whose trait or item rewards adjacent allies touches at least one ally;
- without a carry, the main tank leans to the layout's side.

## Not rules (checked and left out)

- **Range 3 means the third row.** Short-range casters work from the back as well, so they stand there (R2).
- **A lone tank far forward, the rest pulled back.** It can make sense for a tank holding an item that grows stronger the more enemies target it, but it is a choice for a specific matchup, not a default, and it would put tanks outside the front rows the lessons teach.
- **Placing by ability shape (cones, lines).** Where a cone or line lands depends on the enemy's layout, which a starting position cannot know.
- **All damage on one side.** Stacking every unit on the carry's side leaves the other side open; the front line reaches across the middle instead (R5).
