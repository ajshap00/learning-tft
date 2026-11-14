import "server-only";

import { RATING_CONFIG_VERSION } from "@/config/rating";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import type { RiotMatchDto } from "@/lib/riot/types";
import { getSetLookup, standardQueueIds } from "@/lib/sets";
import { ownPuuid } from "./extract";
import { gradeStoredGame } from "./grading";

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function isUniqueClash(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
}

/**
 * Makes sure every normal and ranked game of the player has a coaching grade
 * from the current thresholds. Games with no grade, or a grade from an older
 * RATING_CONFIG_VERSION, are graded and saved; the rest are left alone, so
 * calling this again does nothing. Games from other modes are not graded
 * (they are not shown).
 *
 * Called after a sync and before the games list or a game's detail is read,
 * so stored games get grades on first view and are re-graded automatically
 * when config/rating.ts changes.
 */
export async function ensureGrades(prisma: PrismaClient, userId: string): Promise<{ graded: number }> {
  const account = await prisma.riotAccount.findUnique({ where: { userId }, select: { puuid: true } });
  if (!account) return { graded: 0 };

  const pending = await prisma.playerMatch.findMany({
    where: {
      userId,
      match: { queueId: { in: [...standardQueueIds()] } },
      OR: [
        { grade: { is: null } },
        { grade: { is: { configVersion: { not: RATING_CONFIG_VERSION } } } },
      ],
    },
    select: {
      id: true,
      placement: true,
      level: true,
      lastRound: true,
      match: { select: { raw: true, setNumber: true } },
    },
  });

  let graded = 0;
  for (const row of pending) {
    const raw = row.match.raw as unknown as RiotMatchDto;
    // A game kept from a Riot ID linked before is graded for the player who played it.
    const puuid = ownPuuid(raw, row, account.puuid);
    if (!puuid) continue;
    const grade = gradeStoredGame({ raw, setNumber: row.match.setNumber }, puuid, getSetLookup);
    if (!grade) continue;

    const data = {
      overall: grade.overall,
      letter: grade.letter,
      areas: asJson(grade.areas),
      summary: asJson(grade.summary),
      configVersion: grade.configVersion,
    };
    try {
      await prisma.grade.upsert({
        where: { playerMatchId: row.id },
        create: { playerMatchId: row.id, ...data },
        update: data,
      });
      graded++;
    } catch (error) {
      // Two requests grading the same game at once: the other one saved it first.
      if (!isUniqueClash(error)) throw error;
    }
  }
  return { graded };
}
