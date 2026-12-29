/*
  Warnings:

  - A unique constraint covering the columns `[userId]` on the table `Specialist` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Specialist" ADD COLUMN     "userId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Specialist_userId_key" ON "Specialist"("userId");

-- AddForeignKey
ALTER TABLE "Specialist" ADD CONSTRAINT "Specialist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
