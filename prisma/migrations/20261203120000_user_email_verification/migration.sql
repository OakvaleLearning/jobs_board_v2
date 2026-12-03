-- Email verification for new sign-ups.
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

-- Accounts created before verification existed are treated as verified, so
-- existing users aren't suddenly asked to confirm an address they've used for months.
UPDATE "User" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;
