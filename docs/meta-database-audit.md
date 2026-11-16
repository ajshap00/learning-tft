# Meta board database: source audit

Written 2026-11-13 for set 18, patch 18.6 (16.22 in Data Dragon's and tactics.tools' numbering), before the cross-site database (`data/sets/18/meta-comps.json`) was built. It says what each source gives, over which window, how big its sample is, and what we may and may not take from it. The rules on what we may take are in CLAUDE.md (Design section): facts only, no copied text, pictures or tier labels, fetched by hand per patch, robots.txt respected, no source credits in the UI.

## Summary

| Source | How we read it | Comps | Numbers | Window | Sample | List complete? |
|---|---|---|---|---|---|---|
| MetaTFT | fetched (`comps_data` + `comps_stats` API its comps page loads) | 60 clusters | games, avg place, 1st and top-4 rates | whole patch, from 2026-11-06 | 11,424,728 games, Platinum and up | yes |
| tactics.tools | fetched (`__NEXT_DATA__` of `/team-compositions`) | 5 groups + 4 sub-groups inline | games, avg place, 1st and top-4 rates | whole patch, from 2026-11-04 | 97,733 of the site's 492,896 games (its default rank group) | no: only the head of its list is inline |
| TFT Academy | fetched (comps page's inline API answer) | 55 public guides | none | patch 18.6 | not applicable | yes |
| Mobalytics | owner's paste (`.cache/reference/sources/mobalytics-2026-11-13.txt`) | 29 comps | none | patch 18.6 | not applicable | yes (whole page pasted) |
| MetaTFT comps page | owner's paste (`paste-extras-2026-11-13.txt`, first section) | 47 comps | not read (page shows last 3 days only) | last 3 days | not used | yes |
| tactics.tools tags | owner's paste (`paste-extras-2026-11-13.txt`, second section) | 21 comps, names and tags only | none | current | not applicable | no |

Headlines:

1. **Only MetaTFT gives a complete stats population.** Its 60 clusters cover 11.42M games and their games-weighted means are exactly 4.500 average place, 12.5% 1st and 50.0% top 4, as every lobby must average. So a comp can be placed against the rest of MetaTFT's comps.
2. **tactics.tools gives good numbers for few comps.** Its page carries only its first 5 groups inline (9 comps once groups with sub-groups are split), 19.8% of its games; the rest loads later in the browser, which we do not script. Those 9 comps average 4.205: they are the site's best-played comps, not a sample of all of them. Its numbers can be shown and compared with MetaTFT's comp by comp, but a percentile within those 9 would be meaningless, and a comp missing from tactics.tools says nothing about it. The site-wide average place it reports (`initialData.place`) is 4.493, confirming its baseline is the usual 4.5.
3. **The two guide sites give boards and plans, no numbers.** TFT Academy and Mobalytics list comps their writers recommend, with style and difficulty. Being on their lists is a cross-site signal (the comp exists and is recommended), not a performance number.
4. **Windows match.** Both stats sites cover the whole current patch (from its first day, 2026-11-04/06 depending on region roll-out); no numbers from two patches are mixed. The MetaTFT page paste covers only the last 3 days, so its numbers are not used; only its facts are.
5. **Rank ranges differ.** MetaTFT: Platinum and up. tactics.tools: its default rank group (the page does not name it in its data; `rankGroup: 1`). Per-site numbers are therefore shown side by side with that caveat, never averaged raw.

## Per source

### MetaTFT (fetched)

- What: every cluster of its clustering run (`cluster_id` 426): the unit list (`units_string`), the most played build per unit (`builds`, the first build's unit is its lead carry), its levelling tag (`lvl 7`, `Fast 8`; read into the parsed style and, for `lvl N`, the number `rerollLevel`; the tag's words are not kept), how often each emblem is used (`build_items`) and, from `comps_stats`, its placements 1st to 8th over the whole patch.
- Window and sample: whole patch from 2026-11-06, Platinum to Challenger, 11,424,728 games. `comps_data`'s own counts cover only a few days and are used only to tell which clusters its page lists (1% share or more).
- Gaps: no board positions; no difficulty word (its numeric `difficulty` score is not the page's word and is not read). Some comps are split into two clusters by items (Elise reroll: one cluster per item build); the matcher keeps such twins together.
- Not used: the site's tier letters (none are in the API) and its comp names (`name_string`, not read since 2026-11-16).

### tactics.tools (fetched)

- What: per group and sub-group: the most played exact team, the likeliest carry (`carryUnits`), the most played items per unit, games, average place, 1st and top-4 rates, and how often a single emblem is used.
- Window and sample: whole patch from 2026-11-04 in its default rank group; the inline 9 comps hold 97,733 games.
- Gaps: only the head of its list; no play style, no difficulty, no names in the data.
- A group with sub-groups shares its games with them (an Ahri board and an Alune board can sit in one group), so the group is replaced by its sub-groups and no two comps share games.

### TFT Academy (fetched)

- What: 55 public guides, each with a final board (units, stars, items; the guide's board spaces are never read, owner 2026-11-16: positioning is our own, `lib/boards/positioning.ts`), main carry, play style ("4-Cost Fast 8", "3-Cost Reroll"), difficulty word, early board, late upgrades, carousel and augment kinds.
- Window: patch 18.6.
- Gaps: no numbers. Guides are ordered by the site's own display position (`displayIndex`), never by its tier letter (since 2026-11-16); that order is used only by the older card selection (`scripts/lib/meta-boards.mjs`) and is never saved in the database, shown or used to rank. Guide titles are not read.

### Mobalytics (owner's paste)

- What: 29 comps for patch 18.6: units with items, style ("Fast 8", "Level 7 Slow Roll"), difficulty word. The tier letter in each row is skipped by the reader.
- Gaps: no numbers, no board spaces, and the carry is not marked: the reader takes the first listed non-tank unit holding two or more items and marks it `carryInferred`. Its "Level N Slow Roll" means rolling at level N for 3-stars, which TFT Academy calls a reroll, so it is read as a reroll at N.
- Unresolved: three item slugs have no item of that name in set 18's data (`fimbulwinter`, `guardbreaker`, `steadfast-hammer`); they are dropped from the board and listed in the data file's `unresolved`, never guessed. One unit name is spelt the site's way ("The Elder Dragon") and is mapped by hand in `data/sets/18/source-aliases.json`.

### MetaTFT comps page (owner's paste)

- What: per comp its style, difficulty word ("Easy", "Medium", "Hard") and, where shown, "<Trait> Emblem required", plus the units the page lists. These facts are not in the API; they attach to the matching MetaTFT cluster by units.
- Not used: its numbers (last 3 days), its tier letters and names in the UI. It is an annotation: it never counts as one more site agreeing.

### tactics.tools tags (owner's paste)

- What: per comp its name, style and dependency tags ("Items Dependent", "Emblems Dependent"). The other tags ("High Win %", "Consistent") are the site's own descriptions and are not read.
- Gaps: no unit list, so a row is matched only by the unit names in its comp name, its trait and style (a weaker match). All 21 rows say "Items Dependent", so that tag tells comps apart not at all and is not used as a filter or penalty; "Emblems Dependent" (2 rows) is kept as an emblem fact.

## What this means for the database

- Normalising: MetaTFT's complete population allows a within-source score. tactics.tools is shown per comp and used for the agreement check, but not normalised within its partial list.
- Agreement: two stats sites can only disagree on the 9 comps tactics.tools shows; elsewhere agreement means how many sites list the comp. A comp only one site shows is labelled "limited cross-source check".
- Missing numbers are not zero: a comp with no stats is "Not rated yet", never ranked as weak.
- Accessibility facts: emblem dependency comes from MetaTFT's "required" flags, tactics.tools' "Emblems Dependent" tag and the emblem's share of games on the stats sites.

The matching and ranking rules themselves are in `docs/technical-spec.md` ("Meta database").
