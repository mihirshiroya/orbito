-- +goose Up
ALTER TABLE users
 ADD COLUMN preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
 ADD COLUMN "onboardingComplete" BOOLEAN NOT NULL DEFAULT true,
 ADD COLUMN "dayActive" BOOLEAN NOT NULL DEFAULT false;

-- Only new accounts should be routed through onboarding.
ALTER TABLE users ALTER COLUMN "onboardingComplete" SET DEFAULT false;
UPDATE users SET "dayActive" = true WHERE id IN (SELECT "userId" FROM task_sessions WHERE "endedAt" IS NULL);

-- +goose Down
ALTER TABLE users DROP COLUMN preferences, DROP COLUMN "onboardingComplete", DROP COLUMN "dayActive";
