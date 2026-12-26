-- Results stay locked on the server until the admin releases them.
ALTER TABLE "AwardSettings" ADD COLUMN "resultsReleased" BOOLEAN NOT NULL DEFAULT false;
