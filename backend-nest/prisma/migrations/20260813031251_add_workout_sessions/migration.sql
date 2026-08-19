/*
  Warnings:

  - Added the required column `sessionId` to the `workoutSet` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "workoutSet" ADD COLUMN     "sessionId" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "workoutSession" (
    "id" SERIAL NOT NULL,
    "workoutId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workoutSession_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "workoutSession" ADD CONSTRAINT "workoutSession_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workoutSet" ADD CONSTRAINT "workoutSet_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "workoutSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
