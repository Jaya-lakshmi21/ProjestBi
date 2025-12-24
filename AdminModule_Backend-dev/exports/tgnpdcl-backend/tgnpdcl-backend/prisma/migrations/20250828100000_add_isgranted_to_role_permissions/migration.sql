-- Safely add missing column isGranted to role_permissions without affecting existing data
-- This uses IF NOT EXISTS to avoid errors if the column was added elsewhere

ALTER TABLE "role_permissions"
ADD COLUMN IF NOT EXISTS "isGranted" BOOLEAN NOT NULL DEFAULT true;


