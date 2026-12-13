-- P2 (business-rule uniqueness): one declaration per company/type/year/period.
-- Duplicates previously passed silently, which made totals, reminders and
-- reports ambiguous.
CREATE UNIQUE INDEX "Declaration_companyId_type_year_period_key"
  ON "Declaration"("companyId", "type", "year", "period");

-- Tags are matched case-insensitively by the application. Enforce it in the
-- database too so two concurrent requests cannot create "TVA" and "tva".
CREATE UNIQUE INDEX "Tag_companyId_name_lower_key"
  ON "Tag"("companyId", lower(name));
