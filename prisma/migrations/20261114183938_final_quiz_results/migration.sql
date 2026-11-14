-- CreateTable
CREATE TABLE "FinalQuizResult" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "trackId" TEXT NOT NULL,
    "right" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinalQuizResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinalQuizResult_userId_trackId_idx" ON "FinalQuizResult"("userId", "trackId");

-- AddForeignKey
ALTER TABLE "FinalQuizResult" ADD CONSTRAINT "FinalQuizResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
