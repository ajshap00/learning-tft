import rules from "@/data/rules.json";

/**
 * The row of round icons in the game's stage tracker, worked out from the
 * round rules in data/rules.json (which round of a stage is the carousel,
 * which is the monster round, which rounds offer an augment), never typed in
 * as a pattern. Every other round is a fight against another player. A
 * stage ends with its monster round. Stage 1 is different in the real game
 * (a carousel, then three monster rounds, per the set 18 game files); the
 * stage-timeline picture draws it on its own.
 */
export type RoundKind = "fight" | "augment" | "carousel" | "monster";

export type StageRound = {
  /** "3-4": stage 3, round 4. */
  name: string;
  kind: RoundKind;
  /** Already played, being played, or still to come. */
  when: "past" | "now" | "next";
};

export type RoundRules = { carouselRound: number; monsterRound: number; augmentRounds: string };

/** "2-1, 3-2 and 4-2" -> ["2-1", "3-2", "4-2"]. Anything that is not a stage-round pair is skipped. */
export function parseRoundList(text: string): string[] {
  return text
    .split(/,|\band\b/)
    .map((part) => part.trim())
    .filter((part) => /^\d+-\d+$/.test(part));
}

/** Every round of the stage in `stage` ("3-5"), in order, with its kind and whether it is past, now or next. Empty for a malformed stage. */
export function stageRounds(stage: string, roundRules: RoundRules = rules): StageRound[] {
  const match = /^(\d+)-(\d+)$/.exec(stage.trim());
  if (!match) return [];
  const stageNumber = Number(match[1]);
  const now = Number(match[2]);
  const augments = new Set(parseRoundList(roundRules.augmentRounds));
  const count = Math.max(roundRules.monsterRound, roundRules.carouselRound, now);
  return Array.from({ length: count }, (_, i) => {
    const round = i + 1;
    const name = `${stageNumber}-${round}`;
    const kind: RoundKind =
      round === roundRules.carouselRound
        ? "carousel"
        : round === roundRules.monsterRound
          ? "monster"
          : augments.has(name)
            ? "augment"
            : "fight";
    return { name, kind, when: round < now ? "past" : round === now ? "now" : "next" };
  });
}
