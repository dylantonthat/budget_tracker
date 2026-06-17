-- Dedupe budget categories: keep one row per name (lexicographically smallest id).

CREATE TEMP TABLE "category_keepers" AS
SELECT "name", MIN("id") AS "keep_id"
FROM "BudgetCategory"
GROUP BY "name";

-- Reassign transaction splits from duplicate categories to keeper.
UPDATE "TransactionSplit" AS ts
SET "categoryId" = k."keep_id"
FROM "BudgetCategory" AS bc
JOIN "category_keepers" AS k ON bc."name" = k."name"
WHERE ts."categoryId" = bc."id" AND bc."id" <> k."keep_id";

-- Merge rollover amounts when keeper and duplicate both have same year/month.
UPDATE "MonthlyRollover" AS mr_keep
SET "rolloverAmount" = mr_keep."rolloverAmount" + mr_dup."rolloverAmount"
FROM "MonthlyRollover" AS mr_dup
JOIN "BudgetCategory" AS bc_dup ON mr_dup."categoryId" = bc_dup."id"
JOIN "category_keepers" AS k ON bc_dup."name" = k."name" AND bc_dup."id" <> k."keep_id"
WHERE mr_keep."categoryId" = k."keep_id"
  AND mr_keep."year" = mr_dup."year"
  AND mr_keep."month" = mr_dup."month"
  AND mr_dup."categoryId" = bc_dup."id";

-- Remove duplicate rollovers that were merged into keeper.
DELETE FROM "MonthlyRollover" AS mr_dup
USING "BudgetCategory" AS bc_dup, "category_keepers" AS k, "MonthlyRollover" AS mr_keep
WHERE mr_dup."categoryId" = bc_dup."id"
  AND k."name" = bc_dup."name"
  AND bc_dup."id" <> k."keep_id"
  AND mr_keep."categoryId" = k."keep_id"
  AND mr_keep."year" = mr_dup."year"
  AND mr_keep."month" = mr_dup."month";

-- Reassign remaining rollovers on duplicate categories.
UPDATE "MonthlyRollover" AS mr
SET "categoryId" = k."keep_id"
FROM "BudgetCategory" AS bc
JOIN "category_keepers" AS k ON bc."name" = k."name"
WHERE mr."categoryId" = bc."id" AND bc."id" <> k."keep_id";

-- Delete duplicate category rows.
DELETE FROM "BudgetCategory" AS bc
USING "category_keepers" AS k
WHERE bc."name" = k."name" AND bc."id" <> k."keep_id";

DROP TABLE "category_keepers";

-- Enforce unique category names going forward.
CREATE UNIQUE INDEX "BudgetCategory_name_key" ON "BudgetCategory"("name");
