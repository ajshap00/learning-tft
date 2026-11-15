import { GOLD, ITEMS, REPORT } from "@/config/rating";
import type { AreaKey, AreaResult, GradedArea, GradeLetter } from "@/lib/rating/types";

/**
 * The deeper look at one subject for the report card: how the grades were
 * spread over the player's recent games, whether it is getting better, and
 * plain sentences built from the real numbers in those games. Private to the
 * player; nothing here compares them with anyone else.
 */
export type SubjectDetail = {
  /** Games where this subject was graded. */
  games: number;
  best: number;
  lowest: number;
  /** How many games earned each letter. */
  letters: Record<GradeLetter, number>;
  /** Recent games against the ones before, or null with too few games. */
  trend: { recent: number; earlier: number; recentGames: number; direction: "up" | "down" | "steady" } | null;
  /** Sentences quoting the numbers behind the grade. */
  facts: string[];
};

type Graded<K extends AreaKey> = Extract<GradedArea, { area: K }>;

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function ofGames(count: number, total: number): string {
  return `${count} of ${total} ${total === 1 ? "game" : "games"}`;
}

function only<K extends AreaKey>(results: GradedArea[], key: K): Graded<K>[] {
  return results.filter((r): r is Graded<K> => r.area === key);
}

function goldFacts(games: Graded<"gold">[]): string[] {
  const left = games.map((g) => g.facts.goldLeft);
  const spentBand = GOLD.bands[0].maxGold;
  return [
    `You ended with about ${Math.round(mean(left))} gold on average.`,
    `You ended with ${spentBand} gold or less in ${ofGames(left.filter((g) => g <= spentBand).length, left.length)}.`,
    `The most you had left over in one game was ${Math.max(...left)} gold.`,
  ];
}

function levellingFacts(games: Graded<"levelling">[]): string[] {
  const behind = games.map((g) => Math.max(0, g.facts.expectedLevel - g.facts.level));
  const onPace = behind.filter((b) => b === 0).length;
  const facts = [`You reached the level that matches how long you lasted, or higher, in ${ofGames(onPace, games.length)}.`];
  const one = behind.filter((b) => b === 1).length;
  const more = behind.filter((b) => b >= 2).length;
  if (one > 0) facts.push(`You were 1 level short in ${ofGames(one, games.length)}.`);
  if (more > 0) facts.push(`You were 2 or more levels short in ${ofGames(more, games.length)}.`);
  return facts;
}

function upgradesFacts(games: Graded<"upgrades">[]): string[] {
  const yours = oneDecimal(mean(games.map((g) => g.facts.upgradeValue)));
  const top = oneDecimal(mean(games.map((g) => g.facts.top4MedianUpgradeValue)));
  const matched = games.filter((g) => g.facts.upgradeValue >= g.facts.top4MedianUpgradeValue).length;
  return [
    `Your final teams' upgrades were worth ${yours} on average (a 2-star counts its cost, a 3-star three times its cost). The top-4 teams in your games averaged ${top}.`,
    `Your upgrades were worth as much as the top 4's, or more, in ${ofGames(matched, games.length)}.`,
  ];
}

function itemsFacts(games: Graded<"items">[]): string[] {
  const loose = games.map((g) => g.facts.looseComponents);
  const total = loose.reduce((a, b) => a + b, 0);
  const facts = [
    `Every component was built in ${ofGames(loose.filter((l) => l === 0).length, games.length)}.`,
    `${total} ${total === 1 ? "component was" : "components were"} left unbuilt across these games.`,
  ];
  const long = games.filter((g) => g.facts.carryRuleApplies);
  if (long.length > 0) {
    const carries = long.filter((g) => g.facts.hasFullCarry).length;
    facts.push(
      `Your main carry held ${ITEMS.fullCarryItems} finished items in ${carries} of the ${long.length} ${long.length === 1 ? "game" : "games"} that reached stage ${ITEMS.fullCarryFromStage}.`,
    );
  }
  return facts;
}

function positioningFacts(games: Graded<"positioning">[]): string[] {
  const gaps = games.map((g) => g.facts.expectedPlacement - g.facts.placement);
  const above = gaps.filter((g) => g >= 1).length;
  const below = gaps.filter((g) => g <= -1).length;
  const level = games.length - above - below;
  const average = oneDecimal(mean(gaps));
  const facts = [
    `You finished higher than your team's strength suggested in ${ofGames(above, games.length)}, about where it suggested in ${level}, and lower in ${below}.`,
  ];
  if (Math.abs(average) >= 0.5) {
    facts.push(
      `On average you finished ${Math.abs(average)} ${Math.abs(average) === 1 ? "place" : "places"} ${average > 0 ? "higher" : "lower"} than your team's strength suggested.`,
    );
  } else {
    facts.push("On average you finished about where your team's strength suggested.");
  }
  return facts;
}

function scoutingFacts(games: Graded<"scouting">[]): string[] {
  const contesters = games.map((g) => g.facts.contesters);
  const alone = contesters.filter((c) => c === 0).length;
  const most = Math.max(...contesters);
  const facts = [`No other final team held 2 or more of your strongest units in ${ofGames(alone, games.length)}.`];
  if (most > 0) {
    facts.push(
      `In your most shared game, ${most} other ${most === 1 ? "final team" : "final teams"} held 2 or more of the same units.`,
    );
  }
  return facts;
}

/** Sentences for one subject from the games that graded it. */
export function subjectFacts(key: AreaKey, graded: GradedArea[]): string[] {
  if (graded.length === 0) return [];
  switch (key) {
    case "gold":
      return goldFacts(only(graded, "gold"));
    case "levelling":
      return levellingFacts(only(graded, "levelling"));
    case "upgrades":
      return upgradesFacts(only(graded, "upgrades"));
    case "items":
      return itemsFacts(only(graded, "items"));
    case "positioning":
      return positioningFacts(only(graded, "positioning"));
    case "scouting":
      return scoutingFacts(only(graded, "scouting"));
  }
}

/**
 * The detail for one subject. `results` are that subject's results from the
 * player's games, newest first; games without enough data are skipped.
 */
export function toSubjectDetail(key: AreaKey, results: AreaResult[]): SubjectDetail | null {
  const graded = results.filter((r): r is GradedArea => r.status === "graded" && r.area === key);
  if (graded.length === 0) return null;

  const scores = graded.map((g) => g.score);
  const letters: Record<GradeLetter, number> = { S: 0, A: 0, B: 0, C: 0, D: 0 };
  for (const g of graded) letters[g.letter]++;

  let trend: SubjectDetail["trend"] = null;
  if (graded.length >= REPORT.trendMinGames) {
    const recent = oneDecimal(mean(scores.slice(0, REPORT.trendRecentGames)));
    const earlier = oneDecimal(mean(scores.slice(REPORT.trendRecentGames)));
    const change = recent - earlier;
    const direction = change >= REPORT.trendMinChange ? "up" : change <= -REPORT.trendMinChange ? "down" : "steady";
    trend = { recent, earlier, recentGames: REPORT.trendRecentGames, direction };
  }

  return {
    games: graded.length,
    best: Math.max(...scores),
    lowest: Math.min(...scores),
    letters,
    trend,
    facts: subjectFacts(key, graded),
  };
}
