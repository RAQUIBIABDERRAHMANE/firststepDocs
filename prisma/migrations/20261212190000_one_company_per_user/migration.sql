-- D1 (single company per user): a user belongs to exactly one workspace.
-- Also makes the first-load bootstrap race deterministic: a concurrent loser
-- hits P2002 and re-reads the winner's membership instead of creating a second
-- company.

-- CreateIndex
CREATE UNIQUE INDEX "CompanyMember_userId_key" ON "CompanyMember"("userId");
