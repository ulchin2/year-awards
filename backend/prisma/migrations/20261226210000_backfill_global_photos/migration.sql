-- Photos set before they became global lived on a single nomination.
-- Promote them: members get it as profile photo, custom nominees share
-- it across categories of the same award.
UPDATE "User" u
SET "photoUrl" = n."photoUrl"
FROM (
  SELECT DISTINCT ON ("userId") "userId", "photoUrl"
  FROM "Nominee"
  WHERE "userId" IS NOT NULL AND "photoUrl" IS NOT NULL
  ORDER BY "userId", "createdAt" DESC
) n
WHERE u.id = n."userId" AND u."photoUrl" IS NULL;

UPDATE "Nominee" t
SET "photoUrl" = src."photoUrl"
FROM (
  SELECT DISTINCT ON (n."identityKey", c."awardId")
    n."identityKey", c."awardId", n."photoUrl"
  FROM "Nominee" n
  JOIN "Category" c ON c.id = n."categoryId"
  WHERE n."photoUrl" IS NOT NULL
  ORDER BY n."identityKey", c."awardId", n."createdAt" DESC
) src
JOIN "Category" tc ON tc."awardId" = src."awardId"
WHERE t."categoryId" = tc.id
  AND t."identityKey" = src."identityKey"
  AND t."photoUrl" IS NULL;
