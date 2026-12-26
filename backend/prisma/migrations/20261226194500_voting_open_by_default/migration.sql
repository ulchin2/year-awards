-- Voting now starts open; the admin closes it manually or sets a deadline.
ALTER TABLE "AwardSettings" ADD COLUMN "votingClosesAt" TIMESTAMP(3);
ALTER TABLE "AwardSettings" ALTER COLUMN "votingOpen" SET DEFAULT true;
UPDATE "AwardSettings" SET "votingOpen" = true;
