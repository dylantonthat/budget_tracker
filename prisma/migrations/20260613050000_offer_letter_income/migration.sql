-- AlterTable: add offer-letter fields
ALTER TABLE "IncomeConfig" ADD COLUMN "bonusDayOne" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "IncomeConfig" ADD COLUMN "bonusAnniversary" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "IncomeConfig" ADD COLUMN "rsuCliffMonths" INTEGER NOT NULL DEFAULT 12;
ALTER TABLE "IncomeConfig" ADD COLUMN "employmentStartDate" TIMESTAMP(3);

-- Backfill from legacy signing bonus split
UPDATE "IncomeConfig"
SET
  "bonusDayOne" = "signingBonusGross" * (2.0 / 3.0),
  "bonusAnniversary" = "signingBonusGross" * (1.0 / 3.0)
WHERE "signingBonusGross" > 0;

-- Backfill annual bonus into day-one if no signing bonus was set
UPDATE "IncomeConfig"
SET "bonusDayOne" = "bonusAmount"
WHERE "bonusAmount" > 0 AND "signingBonusGross" = 0;

-- Drop legacy columns
ALTER TABLE "IncomeConfig" DROP COLUMN "bonusAmount";
ALTER TABLE "IncomeConfig" DROP COLUMN "signingBonusGross";
