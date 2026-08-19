/*
  Warnings:

  - You are about to drop the column `exerciseId` on the `profilePr` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userId,slot]` on the table `profilePr` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `exerciseName` to the `profilePr` table without a default value. This is not possible if the table is not empty.
  - Added the required column `slot` to the `profilePr` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "profilePr" DROP CONSTRAINT "profilePr_exerciseId_fkey";

-- DropIndex
DROP INDEX "profilePr_userId_exerciseId_key";

-- AlterTable
ALTER TABLE "profilePr" DROP COLUMN "exerciseId",
ADD COLUMN     "exerciseName" TEXT NOT NULL,
ADD COLUMN     "slot" INTEGER NOT NULL,
ADD COLUMN     "unit" TEXT NOT NULL DEFAULT 'kg';

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "profilePr_userId_slot_key" ON "profilePr"("userId", "slot");
