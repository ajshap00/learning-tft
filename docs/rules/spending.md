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

## 1. Save toward 50 (the default, stages 2-3)

- In stages 2 and 3, save toward 50 gold to earn the most interest.
- Spend in those stages only on:
  - leveling on pace (rule 2), and
  - cheap copies of units you'll keep, bought with gold above your next 10.
- Gold above 50 is not spare. It earns no extra interest, but it buys level tempo and pays for the later roll-down. "No more interest" alone is never a reason to roll it.
- Once you hold 50, try not to drop below it, **except** to level on pace or to stabilize at low health.

## 2. Level on pace (standard boards)

- Level 7 around 3-5 or 4-1. Level 8 around 4-2 for boards built on a 4-cost carry, then do the big roll there.
- Boards built on a 5-cost carry keep going to level 9 before their big roll. 5-cost units are rare in the shop below level 9.
- Leveling on pace can take you below 50. That is allowed: tempo matters more than one round of interest.
- Protect the level 8 roll-down around 4-2. Spending at level 5 or 6 that delays 8, or leaves too little gold for that roll, is a mistake for these boards.

## 3. Reroll boards (the exception, not the default)

- A reroll board stays at a low level on purpose and rolls there for 3-stars of its cheap carry. Its level and timing come from `data/levelling.json` `reroll` rows:
  - **1-cost:** around level 5, rolling from about 3-1.
  - **2-cost:** around level 6 in stage 3, rolling from about 3-2.
  - **3-cost:** level 7 around 4-1, find the carry at 2 stars, then slow roll for the 3-stars.
- **Slow roll:** at that level, roll only the gold above 50, so interest keeps coming in.
- **Roll down (go below 50)** when:
  - health is getting low, or
  - the plan's window is ending with the carry still 1-star (late stage 3 for a 2-cost board).
- **Contest:** one other player on the same carry makes the 3-star much harder. Two or more usually means pivot.

## 4. Win streak: a roll or two

- On a long win streak, a roll or two to keep it can be right when real upgrades would help keep winning: valuable pairs, or units in your final board.
- Never roll down repeatedly at level 6 just for pairs. Keep enough gold to stay on level pace.

## 5. Loss streak: when it ends with spending

- A deliberate loss streak is an advanced choice. The beginner default is to play your strongest board (owner, 2026-11-15).
- If you are already on a loss streak, keep the streak gold while health allows. End it by spending (level and roll to stabilize) around 4-1 at medium health, or earlier if health drops.

## 6. Stage 5 and later

- Spend freely: gold you hold when you're knocked out is wasted.
- Choose between leveling toward 9 and rolling for upgrades by which one makes the board stronger now. Examples: 2-starring your carry beats a level that only adds a weak unit; level 9 is worth it when your 5-cost units or extra trait pieces are ready.

## 7. Low health overrides everything

- When health is low, stop saving. Spend to stabilize now: level for board slots and roll for 2-stars, whatever the stage or board style.
- Going down to almost nothing is right only when you must win now: you're about to be knocked out, or you're stabilizing after a long loss streak.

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
