import "server-only";

import type { PrismaClient } from "@/lib/generated/prisma/client";
import { getQueueLabel, getSetLookup, standardQueueIds } from "@/lib/sets";
import { toUnitView } from "@/lib/sets/catalog";
import { ensureGrades } from "./grades";
import type { AreaResult } from "@/lib/rating/types";
import { toPlayStats, toProfile, type PlayerProfile, type PlayStats } from "./profile";
import { toPlayerGames, type PlayerGames } from "./rows";

/** Most games the list loads. Plenty for now; paging can come with the timeline. */
const LIST_LIMIT = 200;

/** Games the profile chart averages: the most recent graded ones. */
const PROFILE_GAMES = 20;

/** The player's stored games for the Profile page, each with its coaching grade, plus the report card and plain results over them. */
export async function listPlayerGames(
  prisma: PrismaClient,
  userId: string,
): Promise<PlayerGames & { profile: PlayerProfile | null; stats: PlayStats | null }> {
  await ensureGrades(prisma, userId);
  const stored = await prisma.playerMatch.findMany({
    where: { userId },
    orderBy: { match: { playedAt: "desc" } },
    take: LIST_LIMIT,
    select: {
      matchId: true,
      placement: true,
      level: true,
      lastRound: true,
      units: true,
      match: { select: { playedAt: true, queueId: true, setNumber: true } },
      grade: { select: { letter: true, overall: true, areas: true, summary: true } },
    },
  });
  const standard = standardQueueIds();
  const profile = toProfile(
    stored
      .filter((g) => standard.has(g.match.queueId) && g.grade)
      .slice(0, PROFILE_GAMES)
      .map((g) => ({ placement: g.placement, areas: (g.grade?.areas as AreaResult[] | undefined) ?? null })),
  );
  const unitInfo = (setNumber: number, characterId: string) => {
    const lookup = getSetLookup(setNumber);
    const unit = lookup?.unit(characterId);
    return lookup && unit ? toUnitView(unit, lookup) : undefined;
  };
  const listed = toPlayerGames(stored, standard, getQueueLabel, unitInfo);
  return { ...listed, profile, stats: toPlayStats(listed.games) };
}
