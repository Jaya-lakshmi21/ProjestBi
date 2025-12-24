-- Add metrics API configuration fields to generated_apps table
ALTER TABLE "generated_apps" 
ADD COLUMN IF NOT EXISTS "metrics_api_url" TEXT,
ADD COLUMN IF NOT EXISTS "metrics_api_key" TEXT;

-- Add comments for documentation
COMMENT ON COLUMN "generated_apps"."metrics_api_url" IS 'External API URL for fetching metrics data for this app (optional, falls back to EXTERNAL_METRICS_API_URL env var)';
COMMENT ON COLUMN "generated_apps"."metrics_api_key" IS 'API key for external metrics API for this app (optional, falls back to EXTERNAL_METRICS_API_KEY env var)';

