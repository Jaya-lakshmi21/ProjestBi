-- CreateTable
CREATE TABLE "consumption" (
    "id" BIGSERIAL NOT NULL,
    "meterId" INTEGER NOT NULL,
    "readingDatetime" TIMESTAMP(3) NOT NULL,
    "kwhImport" DECIMAL(20,6),
    "kwhExport" DECIMAL(20,6),
    "kvah" DECIMAL(20,6),
    "kvarhImport" DECIMAL(20,6),
    "kvarhExport" DECIMAL(20,6),
    "kwMD" DECIMAL(20,6),
    "kvaMD" DECIMAL(20,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consumption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "consumption_meterId_readingDatetime_key" ON "consumption"("meterId", "readingDatetime");

-- CreateIndex
CREATE INDEX "idx_consumption_meter_time" ON "consumption"("meterId", "readingDatetime");

-- AddForeignKey
ALTER TABLE "consumption" ADD CONSTRAINT "consumption_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "meters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
