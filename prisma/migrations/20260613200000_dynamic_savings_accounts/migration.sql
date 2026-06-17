-- CreateTable
CREATE TABLE "SavingsAccount" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hint" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "role" TEXT,
    "plaidKey" TEXT,

    CONSTRAINT "SavingsAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavingsAccountBalance" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "SavingsAccountBalance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SavingsAccount_name_key" ON "SavingsAccount"("name");

-- CreateIndex
CREATE UNIQUE INDEX "SavingsAccountBalance_snapshotId_accountId_key" ON "SavingsAccountBalance"("snapshotId", "accountId");

-- AddForeignKey
ALTER TABLE "SavingsAccountBalance" ADD CONSTRAINT "SavingsAccountBalance_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "SavingsSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavingsAccountBalance" ADD CONSTRAINT "SavingsAccountBalance_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "SavingsAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed default accounts
INSERT INTO "SavingsAccount" ("id", "name", "hint", "sortOrder", "role", "plaidKey") VALUES
  ('acct_ef', 'Emergency Fund', NULL, 1, 'emergency_fund', NULL),
  ('acct_roth', 'Fidelity Roth IRA', NULL, 2, NULL, 'roth_ira'),
  ('acct_401k', 'Fidelity 401k', NULL, 3, NULL, 'k401'),
  ('acct_robinhood', 'Robinhood', NULL, 4, NULL, 'robinhood'),
  ('acct_wells', 'Wells Fargo', 'Cash / checking', 5, NULL, NULL),
  ('acct_rsu', 'RSU / Equity Value', 'Vested shares market value', 6, 'equity', NULL);

-- Migrate existing snapshot balances
INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_ef',
  s."id",
  'acct_ef',
  s."emergencyFundBalance"
FROM "SavingsSnapshot" s;

INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_roth',
  s."id",
  'acct_roth',
  s."rothIraBalance"
FROM "SavingsSnapshot" s;

INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_401k',
  s."id",
  'acct_401k',
  s."k401Balance"
FROM "SavingsSnapshot" s;

INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_robinhood',
  s."id",
  'acct_robinhood',
  s."robinhoodBalance"
FROM "SavingsSnapshot" s;

INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_wells',
  s."id",
  'acct_wells',
  s."wellsFargoBalance"
FROM "SavingsSnapshot" s;

INSERT INTO "SavingsAccountBalance" ("id", "snapshotId", "accountId", "balance")
SELECT
  'bal_' || s."id" || '_rsu',
  s."id",
  'acct_rsu',
  s."rsuValue"
FROM "SavingsSnapshot" s;

-- Drop legacy columns
ALTER TABLE "SavingsSnapshot" DROP COLUMN "emergencyFundBalance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "rothIraBalance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "k401Balance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "robinhoodBalance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "wellsFargoBalance";
ALTER TABLE "SavingsSnapshot" DROP COLUMN "rsuValue";
