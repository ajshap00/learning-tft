-- CreateEnum
CREATE TYPE "SampleTier" AS ENUM ('EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER');

-- CreateEnum
CREATE TYPE "SampleMatchStatus" AS ENUM ('queued', 'stored', 'skipped', 'failed');

-- CreateEnum
CREATE TYPE "SampleRunStatus" AS ENUM ('running', 'done', 'stopped', 'failed');

-- CreateEnum
CREATE TYPE "RiotNameKind" AS ENUM ('unit', 'item', 'trait');

-- CreateTable
CREATE TABLE "RiotName" (
    "id" SMALLSERIAL NOT NULL,
    "setNumber" SMALLINT NOT NULL,
    "kind" "RiotNameKind" NOT NULL,
    "apiName" TEXT NOT NULL,

    CONSTRAINT "RiotName_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleRun" (
    "id" SERIAL NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "status" "SampleRunStatus" NOT NULL DEFAULT 'running',
    "region" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "newMatches" INTEGER NOT NULL DEFAULT 0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB,
    "message" TEXT,

    CONSTRAINT "SampleRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleMatch" (
    "id" SERIAL NOT NULL,
    "matchId" TEXT NOT NULL,
    "status" "SampleMatchStatus" NOT NULL DEFAULT 'queued',
    "seedTier" "SampleTier" NOT NULL,
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "runId" INTEGER NOT NULL,
    "processedAt" TIMESTAMP(3),
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "reason" TEXT,
    "setNumber" SMALLINT,
    "setCoreName" TEXT,
    "queueId" SMALLINT,
    "gameType" TEXT,
    "endResult" TEXT,
    "dataVersion" TEXT,
    "playedAt" TIMESTAMP(3),
    "gameCreation" TIMESTAMP(3),
    "gameLength" DOUBLE PRECISION,
    "patch" TEXT,
    "patchBoundary" BOOLEAN,

    CONSTRAINT "SampleMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleBoard" (
    "matchId" INTEGER NOT NULL,
    "seat" SMALLINT NOT NULL,
    "placement" SMALLINT NOT NULL,
    "level" SMALLINT NOT NULL,
    "lastRound" SMALLINT NOT NULL,
    "goldLeft" SMALLINT NOT NULL,
    "timeEliminated" DOUBLE PRECISION,
    "win" BOOLEAN,
    "tier" "SampleTier",
    "division" SMALLINT,
    "units" SMALLINT[],
    "traits" SMALLINT[],

    CONSTRAINT "SampleBoard_pkey" PRIMARY KEY ("matchId","seat")
);

-- CreateTable
CREATE TABLE "SampleRaw" (
    "matchId" INTEGER NOT NULL,
    "setNumber" SMALLINT NOT NULL,
    "patch" TEXT NOT NULL,
    "gzip" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SampleRaw_pkey" PRIMARY KEY ("matchId")
);

-- CreateIndex
CREATE UNIQUE INDEX "RiotName_setNumber_kind_apiName_key" ON "RiotName"("setNumber", "kind", "apiName");

-- CreateIndex
CREATE UNIQUE INDEX "SampleMatch_matchId_key" ON "SampleMatch"("matchId");

-- CreateIndex
CREATE INDEX "SampleMatch_status_id_idx" ON "SampleMatch"("status", "id");

-- CreateIndex
CREATE INDEX "SampleMatch_setNumber_patch_idx" ON "SampleMatch"("setNumber", "patch");

-- CreateIndex
CREATE INDEX "SampleRaw_setNumber_patch_idx" ON "SampleRaw"("setNumber", "patch");

-- AddForeignKey
ALTER TABLE "SampleBoard" ADD CONSTRAINT "SampleBoard_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "SampleMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SampleRaw" ADD CONSTRAINT "SampleRaw_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "SampleMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
