# Spending rules (one rule set for the whole site)

Every lesson, replay, interactive picture (lib/lessons/*), practice task, quiz, board line and coaching-grade tip that says when to save, level or roll must agree with this page. If content needs a move this page doesn't cover, add the rule here first.

Level timings come from `data/levelling.json` (rules of thumb, not game rules); interest, XP and shop odds come from `data/rules.json` and `data/sets/<set>/`. Don't type those numbers into content: use the data.

The owner approved the beginner default (2026-11-14) and its refinements (2026-11-15). Write every line as "it depends on X", naming the deciding facts below. Never write an absolute rule.

## The deciding facts

In order of weight:

1. **Health.** Low health overrides everything below.
2. **Board style.** A standard leveling board (fast 8 for a 4-cost carry, level 9 for a 5-cost carry) works differently from a reroll board (it stays at a low level and rolls for 3-stars).
3. **Stage, and level pace.** Are you on pace for the next level?
4. **Streak.** A long win streak, or a long loss streak.
5. **Contest.** How many other players want your units.
6. **Augment round.** With medium or high health and a steady board, waiting one round to see the augment (2-1, 3-2, 4-2) can beat leveling or rolling now. Never at low health.

## 1. Save toward 50 (the default, stages 2-3)

- In stages 2 and 3, save toward 50 gold to earn the most interest.
- Spend in those stages only on:
  - leveling on pace (rule 2);
  - units that make the board stronger now: copies of units you'll keep (a first copy on the bench counts when your final board keeps that unit), or a unit to hold items, bought with gold above your last full 10;
  - the purposeful rolls listed under "Early rolls need a purpose" below.
- Stage 1: buy units freely. Gold is low, interest barely starts, and early pairs and item holders win the first fights.
- Gold above 50 is not spare. It earns no extra interest, but it buys level tempo and pays for the later roll-down. "No more interest" alone is never a reason to roll it.
- Once you hold 50, try not to drop below it, **except** to level on pace or to stabilize at low health.

## 2. Level on pace (standard boards)

- Timings come from `data/levelling.json` (`normal` rows; use the placeholders such as `{{level7Round}}`, never type rounds). Roughly: level 7 around 3-5 or 4-1; level 8 around 4-2 (4-1 on a loss streak, up to 4-5 on mixed results); level 9 in stage 5.
- On a win streak the "winning" timings apply. Separately, at any streak, level a round early when you're one buy away or a strong unit is waiting, using gold above 50 (a win streak is not required for that).
- Boards built on a 4-cost carry do their big roll at level 8. Roll until the carry and main tank are upgraded and the board can win, then stop and rebuild toward 50. If the board already wins, roll lightly. Short of gold for both at 4-2: at medium or low health, level when a strong unit waits and roll around 4-5.
- After the big roll (4-3 to 4-7): roll only the gold above 50 for upgrades, or save toward the next level.
- A 4-cost board levels to 9 in stage 5, sooner when its units are 2-star and gold is spare.
- Boards built on a 5-cost carry reach 8 on the usual pace, then keep going to level 9 before their big roll. 5-cost units are rare in the shop below level 9.
- Leveling on pace can take you below 50. That is allowed: tempo matters more than one round of interest.
- Protect the level 8 roll-down around 4-2. Spending at level 5 or 6 that delays 8, or leaves too little gold for that roll, is a mistake for these boards.

## 3. Reroll boards (the exception, not the default)

- A reroll board stays at a low level on purpose and rolls there for 3-stars of its cheap carry. Its level and timing come from `data/levelling.json` `reroll` rows:
  - **1-cost:** around level 5, rolling from about 3-1.
  - **2-cost:** around level 6 in stage 3, rolling from about 3-2.
  - **3-cost:** level 7 around 4-1 and roll for the 2-star carry (going below 50 for it is fine), then slow roll for the 3-stars.
- **Slow roll:** at that level, roll only the gold above 50, so interest keeps coming in.
- **Roll down (go below 50)** when:
  - health is getting low, or
  - the plan's window is ending with the carry still 1-star (late stage 3 for a 2-cost board).
- **Leaving the level:** level again once the 3-stars are done or you settle for the 2-star (a 3-cost board usually settles in stage 5 and levels to 8 then), or on the plan's own rounds (`data/levelling.json` `reroll` rows, e.g. a 2-cost board levels to 7 near 4-5 and 8 near 5-2). Sooner if health gets low.
- **Two reroll levels:** a board that 3-stars both 1-cost and 2-cost units can split its rolls: slow roll at level 5 for the 1-cost 3-stars it fields, then level to 6 once they are done (usually early stage 4) and slow roll there for the rest, mostly 2-costs. That second slow roll follows the same rules: gold above 50 only, roll down if health gets low.
- **The window comes first:** on a reroll board, the plan's window (late stage 3 for a 2-cost board) comes before the 4-1 loss-streak timing in rule 5.
- **Switching plans:** if the carry is badly contested early, move to another plan that shares your units rather than forcing the 3-star.

## 3b. Contest (every board style)

- **Reroll board (3-star target):** one other player collecting your carry makes the 3-star much harder. Race only if you hold clearly more copies than they do; otherwise pivot early. A player who holds a copy or two but plays a different carry isn't collecting it: count their copies as gone from the shop, and keep going if enough are left. Two or more players collecting it: don't chase the 3-star; take the 2-star if it comes on the way (a 3-cost board's roll at its level), then level and pivot to a standard board rather than rolling deeper.
- **Standard board (2-star 4-cost or 5-cost carry):** one rival barely changes a 2-star search; roll at your normal time. Two or more rivals: plan a carry with the same job as a backup and pivot if the roll misses.
- **When the roll has missed** (standard board): you've spent what you planned for the big roll and the carry is still 1-star. If few copies are left in the pool (others hold most of them), pivot instead of rolling deeper; otherwise level and keep looking with the gold above your floor.
- **Pivot** means: stop rolling for that unit; keep any 2-star you have and level on pace, or move to a carry with the same job that your items fit.

## 4. Win streak: a roll or two

- On a long win streak, a roll or two to keep it can be right when real upgrades would help keep winning: valuable pairs, or units in your final board.
- Never roll down repeatedly at level 6 just for pairs. Keep enough gold to stay on level pace.

## 5. Loss streak: when it ends with spending

- A deliberate loss streak is an advanced choice. The beginner default is to play your strongest board (owner, 2026-11-15).
- If you are already on a loss streak, keep the streak gold while health allows. End it by spending (level and roll to stabilize) around 4-1 at medium health, or earlier if health drops.

## 6. Stage 5 and later

- Spend freely: gold you hold when you're knocked out is wasted. Keep gold only when you're saving for a level you'll buy next round.
- Choose between leveling toward 9 and rolling for upgrades by which one makes the board stronger now. Examples: 2-starring your carry beats a level that only adds a weak unit; level 9 is worth it when your 5-cost units or extra trait pieces are ready.

- With few players left: if your place is nearly safe, a bold roll for a big upgrade can pay; if it's contested, take the safe upgrades.

## 7. Low health overrides everything

- When health is low, stop saving. Spend what it takes to stabilize now: level for board slots and roll for 2-stars, whatever the stage or board style; stop once the board can win fights.
- Going down to almost nothing is right only when you must win now: one more loss could knock you out, or you're stabilizing after a long loss streak.

## Early rolls need a purpose (stages 2-3)

Rolling early can be right for:
- a reroll board at its level;
- several valuable pairs with a good chance of real upgrades;
- upgrades to units in your final board;
- protecting a strong win streak when the upgrades really help keep it;
- stabilizing at low health.

Rules for writing about early rolls:
- Every question that expects a roll says why rolling fits.
- Every question that expects a level says why the next level matters more.
- Don't teach that early rolling is always wrong, or that every pair is worth rolling for.
