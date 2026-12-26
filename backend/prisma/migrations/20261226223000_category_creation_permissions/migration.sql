-- Admin can let chosen members (or everyone) create categories directly.
ALTER TABLE "AwardMember" ADD COLUMN "canCreateCategories" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AwardSettings" ADD COLUMN "allCanCreateCategories" BOOLEAN NOT NULL DEFAULT false;
