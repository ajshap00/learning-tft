/**
 * The parts of each lesson picture that a reading card can point at (the
 * guided first view, docs/lesson-content.md "Picture focus"). A section's
 * optional `focus` names one of these for the lesson's `visual`; while that
 * card is open the part is lit and the rest of the picture is dimmed, still
 * visible and still usable. The loader rejects a name that is not listed here,
 * and a test checks that each visual's component marks every listed part with
 * `focusRegion("name")`.
 *
 * Labels finish "Look here first: ..." / "In the picture: ...", so they are
 * short noun phrases in lower case. Never a unit, trait or item name.
 */
export const PICTURE_REGIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "health-bars": {
    list: "the player list",
    result: "what your fight did",
    you: "your row and health",
  },
  "team-strength": {
    tank: "the tank's items, stats and bars",
    checklists: "the two checklists",
    "damage-checklist": "the damage checklist",
    "tank-checklist": "the staying-alive checklist",
  },
  "spend-or-save": {
    moment: "your gold, health and bench",
    health: "the health question",
    path: "the questions that follow",
    move: "the move the path ends on",
  },
  "opening-check": {
    board: "your stage 2 board",
    parts: "the item parts on your bench",
    augment: "the augment you took",
    checklist: "the four boxes",
    plans: "the two plans",
  },
  "starter-boards": {
    boards: "the board buttons",
    board: "the board itself",
    items: "who holds the items",
    traits: "the traits it switches on",
    level: "the level it needs",
    plan: "the board's plan",
  },
  "role-chart": {
    damage: "the Attack and Magic switch",
    place: "where the job stands",
    jobs: "the list of jobs and their units",
  },
  "item-handout": {
    board: "your board",
    items: "the item bench",
    units: "the units you can give it to",
    count: "the running count",
  },
  "fight-review": {
    fights: "the lost fights",
    board: "who fell first",
    fixes: "what you add",
  },
  "look-around": {
    players: "the player list",
    board: "the board",
    traits: "the trait list",
    items: "the item storage",
    bench: "the bench",
    shop: "the shop",
    stage: "the stage tracker",
    gold: "your gold",
    level: "your level",
    odds: "the shop odds",
  },
  "augment-choice": {
    situation: "the moments to pick from",
    moment: "the moment's health, gold and board",
    choices: "the three augments",
  },
};

/** Whether `visual` has a part called `region`. */
export function hasPictureRegion(visual: string, region: string): boolean {
  return Object.prototype.hasOwnProperty.call(PICTURE_REGIONS[visual] ?? {}, region);
}

/** The words for a part of a picture, or null when the visual has no such part. */
export function pictureRegionLabel(visual: string, region: string): string | null {
  return hasPictureRegion(visual, region) ? PICTURE_REGIONS[visual][region] : null;
}

/**
 * Marks an element of a lesson picture as a part a card can point at: spread
 * it on the element (`<div {...focusRegion("board")}>`). Nothing changes until
 * a card names the part.
 */
export function focusRegion(region: string) {
  return { "data-focus-region": region } as const;
}

/**
 * The style rules for a guided picture (components/lesson/PictureGuide), scoped to `[data-guide="<scope>"]`.
 * With a `region`, the parts that neither are, hold nor sit inside the lit part are dimmed (only the outermost
 * such part, so a dimmed part inside a dimmed part is not dimmed twice; 80% keeps muted small print at 4.5:1
 * or better, even on a lit tile), a dimmed part lights up again under the
 * pointer or keyboard focus, and the lit part gets a dashed cream outline, unlike the solid yellow keyboard ring.
 * Region names are checked by the lesson loader (lower-case words and hyphens), so they are safe in a selector.
 */
export function guideCss(scope: string, region: string | null): string {
  const box = `[data-guide="${scope}"]`;
  const base = `${box} [data-focus-region]{transition:opacity 320ms var(--ease-snap),filter 320ms var(--ease-snap)}`;
  if (!region) return base;
  const lit = `[data-focus-region="${region}"]`;
  // A part the reader has picked in the picture itself (`data-picked`, the game screen's picked part) is never dimmed.
  const dimmed = `[data-focus-region]:not(${lit}):not(:has(${lit})):not(${lit} *):not([data-picked])`;
  return [
    base,
    `${box} ${dimmed}:not(${dimmed} *){opacity:.8;filter:saturate(.4)}`,
    `${box} ${dimmed}:is(:hover,:focus-within){opacity:1;filter:none}`,
    `${box} ${lit}{outline:2px dashed var(--color-ink);outline-offset:4px}`,
    `${box} ${lit}:focus{outline-style:solid}`,
  ].join("\n");
}
