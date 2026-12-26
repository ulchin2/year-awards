-- Nominations no longer need approval: approve anything still pending.
UPDATE "Nominee" SET "approved" = true WHERE "approved" = false;
