import { PrismaClient } from '@prisma/client';

// Initialize Prisma Client
const prisma = new PrismaClient();
export async function updateCommCount() {
  try {

    // 1️⃣ Get all unique reading dates (date only, ignoring time)
    const readings = await prisma.$queryRaw`
      SELECT DISTINCT DATE("readingDate") AS dateonly
      FROM meter_readings
      ORDER BY dateonly ASC
    `;

    for (const r of readings) {
      const dateOnly = r.dateonly; // YYYY-MM-DD

      // 2️⃣ Collect all distinct meterIds for this date
      const meterIdsResult = await prisma.meter_readings.findMany({
        where: {
          readingDate: {
            gte: new Date(dateOnly), // start of the day
            lt: new Date(new Date(dateOnly).getTime() + 24 * 60 * 60 * 1000), // next day
          },
        },
        select: { meterId: true },
        distinct: ['meterId'],
      });

      const meterIds = meterIdsResult.map(m => m.meterId);

      // 3️⃣ Upsert into comm_count (insert if not exists, update if exists)
      await prisma.comm_count.upsert({
        where: { reading_date: new Date(dateOnly) },
        update: { meterids: meterIds },
        create: {
          reading_date: new Date(dateOnly),
          meterids: meterIds,
        },
      });
    }
  } catch (error) {
    console.error('🚨 Error in updateCommCount:', error);
  }
}
