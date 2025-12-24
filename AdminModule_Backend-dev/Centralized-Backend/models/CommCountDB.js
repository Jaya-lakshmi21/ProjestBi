import prisma from '../config/prisma.js';

/**
 * Get communication counts for given meterIds and date
 * @param {Array<number>} meterIds - Array of meter IDs to filter
 * @param {string} [date] - Optional date string in YYYY-MM-DD format. Defaults to latest date.
 * @returns {Object} { communicatingCount, nonCommunicatingCount, totalCount, readingDate }
 */
export async function getCommCountByMeters(meterIds, date = null) {
  // 1️⃣ Fetch comm_count row
  const latest = date
    ? await prisma.comm_count.findFirst({
        where: { reading_date: new Date(date) },
      })
    : await prisma.comm_count.findFirst({
        orderBy: { reading_date: 'desc' },
      });

  if (!latest) {
    // Check if comm_count table has any data at all
    const totalRecords = await prisma.comm_count.count();
    
    if (totalRecords === 0) {
      // Fallback: Calculate communication status from meter_readings
      const targetDate = date ? new Date(date) : new Date();
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1);
      
      // Get latest readings for the given meters on the target date
      const latestReadings = await prisma.meter_readings.findMany({
        where: {
          meterId: { in: meterIds },
          readingDate: {
            gte: startOfDay,
            lt: endOfDay
          }
        },
        select: { meterId: true },
        distinct: ['meterId']
      });
      
      const communicatingMeterIds = latestReadings.map(r => r.meterId);
      const communicatingCount = communicatingMeterIds.length;
      const nonCommunicatingCount = meterIds.length - communicatingCount;
      
      return {
        communicatingCount,
        nonCommunicatingCount,
        totalCount: meterIds.length,
        readingDate: targetDate.toISOString().split('T')[0],
      };
    }
    
    return {
      communicatingCount: 0,
      nonCommunicatingCount: meterIds.length,
      totalCount: meterIds.length,
      readingDate: date || null,
    };
  }

  // 2️⃣ Compare user's meters with comm_count.meterids
  const latestIds = Array.isArray(latest.meterids) ? latest.meterids : [];
  const communicatedMeters = latestIds.filter(id => meterIds.includes(id));
  const commCount = communicatedMeters.length;
  const nonCommCount = meterIds.length - commCount;

  return {
    communicatingCount: commCount,
    nonCommunicatingCount: nonCommCount,
    totalCount: meterIds.length,
    readingDate: latest.reading_date,
  };
}

export async function getMeterIdsByLocation(locationId) {
  try {
    const meters = await prisma.meters.findMany({
      where: { locationId },
      select: { id: true }, // fetch only meterId
    });

    return meters.map(m => m.id); // return array of ids
  } catch (error) {
    console.error("Error fetching meterIds by locationId:", error);
    throw error;
  }
}

// Return communicating meter IDs for a given date (defaults to latest)
export async function getCommunicatingMeterIds(date = null) {
  try {
    const row = date
      ? await prisma.comm_count.findFirst({ where: { reading_date: new Date(date) } })
      : await prisma.comm_count.findFirst({ orderBy: { reading_date: 'desc' } });

    if (row && Array.isArray(row.meterids)) {
      return { meterIds: row.meterids, readingDate: row.reading_date };
    }

    // Fallback: no comm_count rows; return empty set
    return { meterIds: [], readingDate: date || null };
  } catch (error) {
    console.error('Error fetching communicating meter IDs:', error);
    return { meterIds: [], readingDate: date || null };
  }
}

// Intersect communicating meters with a provided scope list
export async function getCommunicatingMeterIdsByMeters(scopeMeterIds = [], date = null) {
  const { meterIds, readingDate } = await getCommunicatingMeterIds(date);
  if (!scopeMeterIds || scopeMeterIds.length === 0) {
    return { meterIds: meterIds || [], readingDate };
  }
  const scopeSet = new Set(scopeMeterIds);
  const intersect = (meterIds || []).filter(id => scopeSet.has(id));
  return { meterIds: intersect, readingDate };
}
