-- AlterTable
ALTER TABLE "IncomeConfig" ADD COLUMN "taxJurisdiction" TEXT NOT NULL DEFAULT 'DC';
ALTER TABLE "IncomeConfig" ADD COLUMN "filingStatus" TEXT NOT NULL DEFAULT 'single';
ALTER TABLE "IncomeConfig" ALTER COLUMN "effectiveTaxRate" SET DEFAULT 0.32;
