-- CreateTable
CREATE TABLE "LeagueEntries" (
    "puuid" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "entries" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeagueEntries_pkey" PRIMARY KEY ("platform","puuid")
);
