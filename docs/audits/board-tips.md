# Board tips: Play it when / Skip it when

Generated 2026-11-16 from `lib/boards/when.ts` (`whenBox`, `boardPath`) and `lib/boards/priority.ts` for all 42 saved set 18 boards and variants, after the path rewrite (owner, 2026-11-16): a board is recommended by the natural way from an early opener into it, not by its final traits. Each board is one of three paths, derived from its facts:

- **Carry path** (20 boards): the carry costs 3 or less and the plan plays it early or rolls it to 3 stars, so finding its copies early matters. The line names its early copies, with the carry's own opener trait ("or a Blackthorn opener") unless another trait has clearly more units leading in ("with a Defender opener around them").
- **Trait path** (16 boards): an opener trait leads into the final board (`openerTraits`): it is on in the final board, one of the plan's early units has it (a board without a saved early board: one of its 1- and 2-cost units), the set has enough 1- and 2-cost units to open with it, an early unit stays or a 1- or 2-cost final unit carries it (or two early units share it), and it matters in the final board (three or more units, or the leading units switch it on alone). A tank-only trait counts only in that last way. When the carry sits outside the trait (emblems aside) and is bought late, an opener of its damage type with the right items is named as the fallback.
- **Item path** (6 boards): no trait leads in, so any strong opener of the carry's damage type works; the board's own trait is said not to be needed early.

Skip lists: health and gold for the plan, then a one-rival contest for a 3-star carry, then items that don't fit (the carry's two most needed components). Each board shows its card's Plan line for cross-reading, its path, and its carousel and augment priority rows. Regenerate by printing `getRecommendedBoards()` boards' `when` lists with `boardPath`, `carouselPriority` and `augmentPriority`; the tests in `tests/boards-derive.test.ts`, `tests/boards-when.test.ts` and `tests/boards-priority.test.ts` check counts, length, wording, paths, components and order.

### Riftbeast Brambleback (`da-brambleback18`)

Plan line: A fast 9 board: roll at 8, then level.

Path: trait path: Riftbeast (Brambleback has it).

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: a Riftbeast opener; Brambleback shares that trait.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Rods for its carry.

Carousel priority: Vest, Cloak, Belt. Augment priority: Items, Combat, Economy.

### Vanguard Alune (`da-18-alune`)

Plan line: A fast 9 board: level up first, roll later.

Path: item path: any strong AP opener with the carry's items.

Play it when:
- You can safely reach level 9 with gold left to spend.
- Any strong AP opener works; Vanguard units aren't needed early.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Tears and Rods for its carry.

Carousel priority: Tear, Rod, Gloves. Augment priority: Economy, Items, Combat.

### Adaptor Master Yi (`da-18-masteryi-ad`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Master Yi copies, or a Blossom opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Master Yi.
- Ideal: early Master Yi copies or a Blossom opener.

Skip it when:
- Your health is too low to wait for Master Yi copies.
- Another player is already going for Master Yi.

Carousel priority: Vest, Bow, Rod. Augment priority: Items, Economy, Combat.

### Invoker Ahri (`da-18-ahri`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Blossom (Ahri has it).

Play it when:
- You can reach level 8 with enough gold to roll for Ahri.
- Ideal: a Blossom opener; Ahri shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Gloves and Rods for its carry.

Carousel priority: Gloves, Belt, Rod. Augment priority: Items, Economy, Combat.

### Elderwood Draven (`da-draven18`)

Plan line: A fast 9 board: level up first, roll later.

Path: trait path: Elderwood; fallback: an attack damage opener with the right items.

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: an Elderwood opener; an attack damage opener with the right items can work.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Swords for its carry.

Carousel priority: Bow, Sword, Cloak. Augment priority: Economy, Items, Combat.

### Blossom Master Yi (`da-18-masteryi-ad-2`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Master Yi copies, or a Blossom opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Master Yi.
- Ideal: early Master Yi copies or a Blossom opener.

Skip it when:
- Your health is too low to wait for Master Yi copies.
- Another player is already going for Master Yi.

Carousel priority: Vest, Bow, Belt. Augment priority: Economy, Items, Combat.

### Riftbeast Draven (`da-draven18-2`)

Plan line: A fast 9 board: level up first, roll later.

Path: trait path: Riftbeast; fallback: an attack damage opener with the right items.

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: a Riftbeast opener; an attack damage opener with the right items can work.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Rods for its carry.

Carousel priority: Bow, Rod, Cloak. Augment priority: Economy, Items, Combat.

### Elderwood Mama Beak (`da-crimsonraptor18`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Mama Beak copies, or a Rapidfire opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Mama Beak.
- Ideal: early Mama Beak copies or a Rapidfire opener.

Skip it when:
- Your health is too low to wait for Mama Beak copies.
- Another player is already going for Mama Beak.

Carousel priority: Rod, Bow, Vest. Augment priority: Items, Economy, Combat.

### Blossom and Brawler Ahri (`da-18-ahri-2`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Blossom (Ahri has it).

Play it when:
- You can reach level 8 with enough gold to roll for Ahri.
- Ideal: a Blossom opener; Ahri shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Gloves and Rods for its carry.

Carousel priority: Belt, Gloves, Tear. Augment priority: Economy, Items, Combat.

### Solar Karma (`da-karma18`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Karma copies, or a Blossom opener (its own trait).

Play it when:
- You can stay at level 5 and roll there for Karma.
- Ideal: early Karma copies or a Blossom opener.

Skip it when:
- Your health is too low to wait for Karma copies.
- Another player is already going for Karma.

Carousel priority: Rod, Tear, Gloves. Augment priority: Economy, Items, Combat.

### Elderwood Aphelios (`da-18-aphelios`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Elderwood; fallback: an attack damage opener with the right items.

Play it when:
- You can reach level 8 with enough gold to roll for Aphelios.
- You have an Elderwood Emblem.
- Ideal: an Elderwood opener; an attack damage opener with the right items can work.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Bows and Rods for its carry.

Carousel priority: Bow, Vest, Rod. Augment priority: Items, Economy, Combat.

### Invoker Teemo (`da-18-teemo`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Teemo copies, or a Sprykin opener (its own trait).

Play it when:
- You can stay at level 6 and roll there for Teemo.
- Ideal: early Teemo copies or a Sprykin opener.

Skip it when:
- Your health is too low to wait for Teemo copies.
- Another player is already going for Teemo.

Carousel priority: Gloves, Belt, Rod. Augment priority: Items, Economy, Combat.

### Adaptor Sivir (`da-18-sivir`)

Plan line: A fast 8 board: level up first, roll later.

Path: item path: any strong opener with the carry's items.

Play it when:
- You can reach level 8 with enough gold to roll for Sivir.
- Any strong opener works; Adaptor units aren't needed early.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Swords and Tears for its carry.

Carousel priority: Sword, Tear, Belt. Augment priority: Economy, Items, Combat.

### Sprykin Azir (`da-18-azir`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Azir copies, or a Blackthorn opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Azir.
- Ideal: early Azir copies or a Blackthorn opener.

Skip it when:
- Your health is too low to wait for Azir copies.
- Another player is already going for Azir.

Carousel priority: Rod, Vest, Bow. Augment priority: Items, Economy, Combat.

### Vanguard Elise (`da-18-elise`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Elise copies, or a Vanguard opener (its own trait).

Play it when:
- You can stay at level 6 and roll there for Elise.
- Ideal: early Elise copies or a Vanguard opener.

Skip it when:
- Your health is too low to wait for Elise copies.
- Another player is already going for Elise.

Carousel priority: Vest, Bow, Rod. Augment priority: Items, Economy, Combat.

### Spellweaver Veigar (`da-18-veigar`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Veigar copies, or a Spellweaver opener (its own trait).

Play it when:
- You can stay at level 5 and roll there for Veigar.
- Ideal: early Veigar copies or a Spellweaver opener.

Skip it when:
- Your health is too low to wait for Veigar copies.
- Another player is already going for Veigar.

Carousel priority: Tear, Rod, Gloves. Augment priority: Items, Economy, Combat.

### Adaptor Aphelios (`da-18-aphelios-2`)

Plan line: A fast 8 board: level up first, roll later.

Path: item path: any strong attack damage opener with the carry's items.

Play it when:
- You can reach level 8 with enough gold to roll for Aphelios.
- Any strong attack damage opener works; Adaptor units aren't needed early.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Bows and Swords for its carry.

Carousel priority: Bow, Sword, Gloves. Augment priority: Items, Economy, Combat.

### Juggernaut and Primal Zyra (`da-18-zyra`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Juggernaut; fallback: an AP opener with the right items.

Play it when:
- You can reach level 8 with enough gold to roll for Zyra.
- Ideal: a Juggernaut opener; an AP opener with the right items can work.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Tears and Swords for its carry.

Carousel priority: Sword, Tear, Rod. Augment priority: Items, Economy, Combat.

### Summoner Malphite (`da-18-malphite`)

Plan line: A fast 8 board: level up first, roll later.

Path: item path: any strong AP opener with the carry's items.

Play it when:
- You can reach level 8 with enough gold to roll for Malphite.
- Any strong AP opener works; Summoner units aren't needed early.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Tears and Swords for its carry.

Carousel priority: Tear, Rod, Sword. Augment priority: Items, Economy, Combat.

### Solar Akali (`da-18-akali-ad`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Akali copies, with a Solar opener.

Play it when:
- You can stay at level 5 and roll there for Akali.
- Ideal: early Akali copies with a Solar opener around them.

Skip it when:
- Your health is too low to wait for Akali copies.
- Another player is already going for Akali.

Carousel priority: Gloves, Vest, Rod. Augment priority: Combat, Items, Economy.

### Riftbeast Sivir (`da-18-sivir-2`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Riftbeast; fallback: an attack damage opener with the right items.

Play it when:
- You can reach level 8 with enough gold to roll for Sivir.
- Ideal: a Riftbeast opener; an attack damage opener with the right items can work.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Gloves and Bows for its carry.

Carousel priority: Gloves, Bow, Belt. Augment priority: Economy, Items, Combat.

### Juggernaut Ashe (`da-18-ashe`)

Plan line: A fast 9 board: level up first, roll later.

Path: item path: any strong attack damage opener with the carry's items.

Play it when:
- You can safely reach level 9 with gold left to spend.
- Any strong attack damage opener works; Juggernaut units aren't needed early.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Tears for its carry.

Carousel priority: Bow, Sword, Tear. Augment priority: Items, Economy, Combat.

### Executioner Ezreal (`da-18-ezreal`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Elderwood (Ezreal has it).

Play it when:
- You can reach level 8 with enough gold to roll for Ezreal.
- Ideal: an Elderwood opener; Ezreal shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Swords and Tears for its carry.

Carousel priority: Sword, Belt, Tear. Augment priority: Items, Economy, Combat.

### Fae and Sprykin Tristana (`da-18-tristana`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Tristana copies, or a Fae opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Tristana.
- Ideal: early Tristana copies or a Fae opener.

Skip it when:
- Your health is too low to wait for Tristana copies.
- Another player is already going for Tristana.

Carousel priority: Rod, Bow, Sword. Augment priority: Items, Economy, Combat.

### Solar and Elderwood Kayle (`da-18-kayle`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Kayle copies, or a Solar opener (its own trait).

Play it when:
- You can stay at level 6 and roll there for Kayle.
- Ideal: early Kayle copies or a Solar opener.

Skip it when:
- Your health is too low to wait for Kayle copies.
- Another player is already going for Kayle.

Carousel priority: Rod, Belt, Bow. Augment priority: Economy, Items, Combat.

### Defender Cassiopeia (`da-18-cassiopeia`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Cassiopeia copies, with a Defender opener.

Play it when:
- You can stay at level 7 and roll there for Cassiopeia.
- Ideal: early Cassiopeia copies with a Defender opener around them.

Skip it when:
- Your health is too low to wait for Cassiopeia copies.
- Another player is already going for Cassiopeia.

Carousel priority: Tear, Rod, Sword. Augment priority: Items, Economy, Combat.

### Juggernaut Caitlyn (`da-18-caitlyn`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Caitlyn copies, with a Juggernaut opener.

Play it when:
- You can stay at level 6 and roll there for Caitlyn.
- Ideal: early Caitlyn copies with a Juggernaut opener around them.

Skip it when:
- Your health is too low to wait for Caitlyn copies.
- Another player is already going for Caitlyn.

Carousel priority: Rod, Bow, Cloak. Augment priority: Economy, Items, Combat.

### Fae Xayah (`da-18-xayah`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Xayah copies, or a Fae opener (its own trait).

Play it when:
- You can stay at level 5 and roll there for Xayah.
- Ideal: early Xayah copies or a Fae opener.

Skip it when:
- Your health is too low to wait for Xayah copies.
- Another player is already going for Xayah.

Carousel priority: Sword, Bow, Cloak. Augment priority: Combat, Items, Economy.

### Solar and Inferno Kayle (`da-18-kayle-2`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Kayle copies, or a Solar opener (its own trait).

Play it when:
- You can stay at level 6 and roll there for Kayle.
- Ideal: early Kayle copies or a Solar opener.

Skip it when:
- Your health is too low to wait for Kayle copies.
- Another player is already going for Kayle.

Carousel priority: Rod, Bow, Belt. Augment priority: Economy, Items, Combat.

### Blackthorn Warwick (`da-18-warwick`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Warwick copies, or a Ravager opener (its own trait).

Play it when:
- You can stay at level 6 and roll there for Warwick.
- Ideal: early Warwick copies or a Ravager opener.

Skip it when:
- Your health is too low to wait for Warwick copies.
- Another player is already going for Warwick.

Carousel priority: Sword, Belt, Vest. Augment priority: Items, Economy, Combat.

### Blossom Ashe (`da-18-ashe-2`)

Plan line: A fast 9 board: level up first, roll later.

Path: trait path: Blossom (Ashe has it).

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: a Blossom opener; Ashe shares that trait.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Tears for its carry.

Carousel priority: Bow, Tear, Gloves. Augment priority: Economy, Items, Combat.

### Vanguard Aphelios (`da-18-aphelios-3`)

Plan line: A fast 8 board: level up first, roll later.

Path: item path: any strong attack damage opener with the carry's items.

Play it when:
- You can reach level 8 with enough gold to roll for Aphelios.
- Any strong attack damage opener works; Vanguard units aren't needed early.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Bows and Swords for its carry.

Carousel priority: Bow, Sword, Vest. Augment priority: Items, Economy, Combat.

### Invoker Morgana (`da-18-morgana`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Invoker (Morgana has it).

Play it when:
- You can reach level 8 with enough gold to roll for Morgana.
- Ideal: an Invoker opener; Morgana shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Rods and Bows for its carry.

Carousel priority: Rod, Belt, Tear. Augment priority: Economy, Items, Combat.

### Elderwood Ezreal (`da-18-ezreal-2`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Elderwood (Ezreal has it).

Play it when:
- You can reach level 8 with enough gold to roll for Ezreal.
- Ideal: an Elderwood opener; Ezreal shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Swords and Gloves for its carry.

Carousel priority: Belt, Sword, Gloves. Augment priority: Economy, Items, Combat.

### Vanguard Morgana (`da-18-morgana-2`)

Plan line: A fast 9 board: roll at 8, then level.

Path: trait path: Coven (Morgana has it).

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: a Coven opener; Morgana shares that trait.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Rods and Bows for its carry.

Carousel priority: Rod, Belt, Tear. Augment priority: Items, Economy, Combat.

### Blossom, Brawler and Hunter Ahri (`da-18-ahri-3`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Blossom (Ahri has it).

Play it when:
- You can reach level 8 with enough gold to roll for Ahri.
- Ideal: a Blossom opener; Ahri shares that trait.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Gloves and Tears for its carry.

Carousel priority: Gloves, Belt, Sword. Augment priority: Economy, Items, Combat.

### Juggernaut and Hunter Zyra (`da-18-zyra-2`)

Plan line: A fast 8 board: level up first, roll later.

Path: trait path: Juggernaut; fallback: an AP opener with the right items.

Play it when:
- You can reach level 8 with enough gold to roll for Zyra.
- Ideal: a Juggernaut opener; an AP opener with the right items can work.

Skip it when:
- Your health or gold is too low to reach level 8 and roll.
- Your items don't fit: this board needs Rods and Tears for its carry.

Carousel priority: Rod, Tear, Belt. Augment priority: Items, Economy, Combat.

### Sprykin Veigar (`da-18-veigar-2`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Veigar copies, or a Sprykin opener (its own trait).

Play it when:
- You can stay at level 5 and roll there for Veigar.
- Ideal: early Veigar copies or a Sprykin opener.

Skip it when:
- Your health is too low to wait for Veigar copies.
- Another player is already going for Veigar.

Carousel priority: Rod, Tear, Gloves. Augment priority: Items, Economy, Combat.

### Fae and Defender Tristana (`da-18-tristana-2`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Tristana copies, or a Fae opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Tristana.
- Ideal: early Tristana copies or a Fae opener.

Skip it when:
- Your health is too low to wait for Tristana copies.
- Another player is already going for Tristana.

Carousel priority: Rod, Bow, Belt. Augment priority: Combat, Items, Economy.

### Solar Aphelios (`da-18-aphelios-4`)

Plan line: A fast 9 board: roll at 8, then level.

Path: trait path: Solar; fallback: an attack damage opener with the right items.

Play it when:
- You can safely reach level 9 with gold left to spend.
- Ideal: a Solar opener; an attack damage opener with the right items can work.

Skip it when:
- Your health or gold is too low to push for level 9.
- Your items don't fit: this board needs Bows and Swords for its carry.

Carousel priority: Cloak, Bow, Sword. Augment priority: Economy, Items, Combat.

### Elderwood Hecarim (`da-18-hecarim`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Hecarim copies, or an Elderwood opener (its own trait).

Play it when:
- You can stay at level 7 and roll there for Hecarim.
- Ideal: early Hecarim copies or an Elderwood opener.

Skip it when:
- Your health is too low to wait for Hecarim copies.
- Another player is already going for Hecarim.

Carousel priority: Cloak, Belt, Vest. Augment priority: Combat, Items, Economy.

### Elderwood Kha'Zix (`da-18-khazix`)

Plan line: A reroll board: stay at a low level and roll there for 3-star key units.

Path: carry path: early Kha'Zix copies.

Play it when:
- You can stay at level 7 and roll there for Kha'Zix.
- Ideal: early Kha'Zix copies holding AP items from the start.

Skip it when:
- Your health is too low to wait for Kha'Zix copies.
- Another player is already going for Kha'Zix.

Carousel priority: Rod, Tear, Vest. Augment priority: Items, Economy, Combat.
