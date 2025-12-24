-- CreateTable
CREATE TABLE IF NOT EXISTS "monitoring_incidents" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitoring_incidents_pkey" PRIMARY KEY ("id")
);

