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
