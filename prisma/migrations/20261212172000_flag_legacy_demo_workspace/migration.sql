-- The historical demo seed hardcoded an OWNER account (demo@atlas-horizon.ma)
-- that was not marked as demo data. Installations created before the isDemo
-- flag existed therefore look like a completed setup and refuse registration.
-- Flag those workspaces so first-run setup works again.

UPDATE "Company"
SET "isDemo" = true
WHERE "id" IN (
  SELECT cm."companyId"
  FROM "CompanyMember" cm
  JOIN "User" u ON u."id" = cm."userId"
  WHERE u."email" = 'demo@atlas-horizon.ma'
);
