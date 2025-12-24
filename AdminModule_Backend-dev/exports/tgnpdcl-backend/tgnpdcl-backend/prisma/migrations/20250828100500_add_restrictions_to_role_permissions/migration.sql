-- Add missing column restrictions to role_permissions safely without data loss

ALTER TABLE "role_permissions"
ADD COLUMN IF NOT EXISTS "restrictions" JSONB;


