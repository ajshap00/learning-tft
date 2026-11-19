# Docs index

One line per doc: what it is and when to read it. Project rules live in `CLAUDE.md` at the repo root.

## Start here

- [technical-spec.md](technical-spec.md): stack, layout, screens, data model, routes and build milestones. The source of truth; read before any build work.
- [code-map.md](code-map.md): where each part of the code lives and which files to open for common changes. Read to find files fast.
- [riot-api-reference.md](riot-api-reference.md): Riot endpoints, limits and policy rules. Read before touching `lib/riot`.
- [rating-spec.md](rating-spec.md): coaching-grade formulas and test cases. Read before touching `lib/rating` or `config/rating.ts`.
- [lesson-content.md](lesson-content.md): lesson shape and wording rules, card figures, picture focus, check questions, stage tips, feedback wording, situations and replays. Read before writing or checking lesson content.

## Content rules

- [rules/spending.md](rules/spending.md): the one rule set for saving, leveling and rolling. Every text that gives spending advice must agree with it.
- [rules/positioning.md](rules/positioning.md): the rules `lib/boards/positioning.ts` follows for every board picture. Read before changing positions.
- [editorial-style-guide.md](editorial-style-guide.md): voice and wording for every word on the site. Read before editing site text.
- [content-review.md](content-review.md): how lesson, replay and quiz content is checked and what still needs a person. Read after a patch or a content change.
- [new-set-runbook.md](new-set-runbook.md): moving the site to a new set (build it beside the live one with `PREVIEW_SET`, `fetch-set-data --pbe`, launch day). Read before starting a new set.

## Design

- [design-system.md](design-system.md): the "Studio Board" look, colors, type and components. Read before building or restyling a screen.
- [design-resources.md](design-resources.md): design tools and game-data sources we use, and the rules for each. Read before building a screen or adding game data.

## Data and compliance

- [meta-database-audit.md](meta-database-audit.md): what each outside board-data source gives and how it is used. Read before changing the board import.
- [compliance-notes.md](compliance-notes.md): player data, Riot policy and deletion requests. Read before changing how player data is stored or deleted.

## Milestone 4b (comp stats, in progress)

- [milestone-4b-plan.md](milestone-4b-plan.md): the plan for our own comp stats from Riot match data.
- [milestone-4b-storage.md](milestone-4b-storage.md): storage audit and plan for the sample.
- [milestone-4b-schema.md](milestone-4b-schema.md): the sample tables (approved and migrated).

## Audits

- [audits/](audits/): audit reports and their status files. `provenance.md` lists what came from other sites and is cited by `CLAUDE.md`; `positioning-review.md`, `board-tips.md` and `stage-boards.md` (the Boards panel's Early / Mid / Late boards, `npm run audit-stage-boards`) are generated reviews of the current boards; the status files track where each audit item stands (`visual-polish-2026-11-17-status.md` for the 2026-11-17 polish pass). The visual audit report itself (`visual-2026-11-16.md`) is a local, untracked file.

## Archive

History, not current truth. Do not follow these; the docs above win.

- [archive/app-instructions.md](archive/app-instructions.md): the original app brief. `technical-spec.md` replaces it.
- [archive/claude-code-handoff.md](archive/claude-code-handoff.md): the setup handoff from 2026-11-11.
- [archive/milestone-4-plan.md](archive/milestone-4-plan.md): the accounts plan. Milestone 4 is built; the code comments that cite its sections still point here.
- [archive/lesson-drafts.md](archive/lesson-drafts.md): the first drafts of the Fundamentals lessons. The live text is in `content/lessons/`.
