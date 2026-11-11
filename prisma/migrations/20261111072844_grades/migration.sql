-- CreateTable
CREATE TABLE "Grade" (
    "id" UUID NOT NULL,
    "playerMatchId" UUID NOT NULL,
    "overall" DOUBLE PRECISION NOT NULL,
    "letter" TEXT NOT NULL,
    "areas" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "configVersion" INTEGER NOT NULL,

    CONSTRAINT "Grade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Grade_playerMatchId_key" ON "Grade"("playerMatchId");

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_playerMatchId_fkey" FOREIGN KEY ("playerMatchId") REFERENCES "PlayerMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
