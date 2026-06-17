-- AlterTable
ALTER TABLE "IncomeConfig" ADD COLUMN     "birthDate" TIMESTAMP(3),
ADD COLUMN     "salaryGrowthRate" DOUBLE PRECISION NOT NULL DEFAULT 0.03;
