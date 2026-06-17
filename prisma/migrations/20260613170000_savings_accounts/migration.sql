-- AlterTable
ALTER TABLE "SavingsSnapshot" ADD COLUMN "rothIraBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "SavingsSnapshot" ADD COLUMN "k401Balance" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "SavingsSnapshot" ADD COLUMN "robinhoodBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "SavingsSnapshot" ADD COLUMN "wellsFargoBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;

UPDATE "SavingsSnapshot" SET "robinhoodBalance" = "brokerageBalance", "wellsFargoBalance" = "cashBalance";

ALTER TABLE "SavingsSnapshot" DROP COLUMN "brokerageBalance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "cashBalance";
