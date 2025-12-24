-- Migration: Replace consumption table with snapshot_data table
-- This migration preserves all data while changing the table name

-- Step 1: Create backup of existing consumption data
CREATE TABLE consumption_backup AS SELECT * FROM consumption;

-- Step 2: Create the new snapshot_data table with specified fields
CREATE TABLE "snapshot_data" (
    "id" BIGSERIAL NOT NULL,
    "meterId" INTEGER NOT NULL,
    "snapshot_Time" TIMESTAMP(3) NOT NULL,
    "kWh_I" DECIMAL(20,6),
    "kWh_E" DECIMAL(20,6),
    "kVAh_I" DECIMAL(20,6),
    "kVAh_E" DECIMAL(20,6),
    "kVArh_Ld_I" DECIMAL(20,6),
    "kVArh_Ld_E" DECIMAL(20,6),
    "kVArh_Lg_I" DECIMAL(20,6),
    "kVArh_Lg_E" DECIMAL(20,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "snapshot_data_pkey" PRIMARY KEY ("id")
);

-- Step 3: Create indexes for snapshot_data table
CREATE UNIQUE INDEX "snapshot_data_meterId_snapshot_Time_key" ON "snapshot_data"("meterId", "snapshot_Time");
CREATE INDEX "idx_snapshot_data_meter_time" ON "snapshot_data"("meterId", "snapshot_Time");

-- Step 4: Add foreign key constraint for snapshot_data
ALTER TABLE "snapshot_data" ADD CONSTRAINT "snapshot_data_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "meters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Step 5: Copy all data from consumption to snapshot_data with field mapping
INSERT INTO snapshot_data (id, "meterId", "snapshot_Time", "kWh_I", "kWh_E", "kVAh_I", "kVAh_E", "kVArh_Ld_I", "kVArh_Ld_E", "kVArh_Lg_I", "kVArh_Lg_E", "createdAt")
SELECT 
    id, 
    "meterId", 
    "readingDatetime" as "snapshot_Time",
    "kwhImport" as "kWh_I", 
    "kwhExport" as "kWh_E", 
    "kvah" as "kVAh_I", 
    NULL as "kVAh_E",  -- No direct mapping, set to NULL
    "kvarhImport" as "kVArh_Ld_I", 
    "kvarhExport" as "kVArh_Ld_E", 
    NULL as "kVArh_Lg_I",  -- No direct mapping, set to NULL
    NULL as "kVArh_Lg_E",  -- No direct mapping, set to NULL
    "createdAt" 
FROM consumption;

-- Step 6: Drop the original consumption table
DROP TABLE consumption;

-- Step 7: Rename snapshot_data to consumption for backward compatibility (optional)
-- ALTER TABLE snapshot_data RENAME TO consumption;
