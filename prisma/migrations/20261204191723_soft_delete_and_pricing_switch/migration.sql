-- AlterTable
ALTER TABLE "Creator" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "purgeAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CreatorProfile" ADD COLUMN     "pricingNote" VARCHAR(300),
ADD COLUMN     "showPricing" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "purgeAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Creator_purgeAt_idx" ON "Creator"("purgeAt");

-- CreateIndex
CREATE INDEX "User_purgeAt_idx" ON "User"("purgeAt");
