import prisma from '../config/prisma.js';

// Simple in-memory cache for frequently accessed data
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Helper function to get cached data or fetch and cache
const getCachedData = async (key, fetchFunction, ttl = CACHE_TTL) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < ttl) {
    return cached.data;
  }

  const data = await fetchFunction();
  cache.set(key, { data, timestamp: Date.now() });
  return data;
};

// Fetch tamper events with optional filters
export const findTamperEvents = async (filters) => {
  // If no date range is specified, default to current month
  let finalFilters = { ...filters };

  // Validate and clean tamperDatetime filter
  if (filters.tamperDatetime) {
    const { gte, lte } = filters.tamperDatetime;

    // Validate gte date
    if (gte && !isNaN(new Date(gte).getTime())) {
      finalFilters.tamperDatetime.gte = new Date(gte);
    } else if (gte) {
      console.warn('Invalid gte date provided:', gte);
      delete finalFilters.tamperDatetime.gte;
    }

    // Validate lte date
    if (lte && !isNaN(new Date(lte).getTime())) {
      finalFilters.tamperDatetime.lte = new Date(lte);
    } else if (lte) {
      console.warn('Invalid lte date provided:', lte);
      delete finalFilters.tamperDatetime.lte;
    }

    // If tamperDatetime object is empty or invalid, remove it
    if (!finalFilters.tamperDatetime.gte && !finalFilters.tamperDatetime.lte) {
      delete finalFilters.tamperDatetime;
    }
  }

  // If no date range is specified after validation, default to current month
  if (!finalFilters.tamperDatetime) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    finalFilters.tamperDatetime = {
      gte: startOfMonth,
      lte: endOfMonth,
    };
  }

  try {
    return await prisma.tamper_events.findMany({
      where: finalFilters,
      include: {
        meters: {
          select: {
            id: true,
            meterNumber: true,
            dtrId: true,
          },
        },
        tamper_code_desc: {
          select: {
            tamperDesc: true,
          },
        },
      },
      orderBy: { tamperDatetime: 'desc' },
      take: 1000, // Limit to 1000 records for performance
    });
  } catch (error) {
    console.error('Prisma query error:', error);
    console.error('Filters that caused the error:', JSON.stringify(finalFilters, null, 2));
    throw error;
  }
};

export const getTamperStats = async (filters = {}) => {
  // If no date range is specified, default to current month
  let baseFilters = { ...filters };

  if (!filters.tamperDatetime) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    baseFilters.tamperDatetime = {
      gte: startOfMonth,
      lte: endOfMonth,
    };
  }

  const total = await prisma.tamper_events.count({ where: baseFilters });

  // For active alerts: count only tamper events that started but haven't been resolved
  // This means events with tamperStatus = 0 (start) that don't have a corresponding
  // tamperStatus = 1 (end) record for the same meter and tamper type
  const active = await getUnresolvedTamperEventsCount(baseFilters);

  const resolved = await prisma.tamper_events.count({
    where: { ...baseFilters, tamperStatus: 1 }, // 1 = end (resolved)
  });

  const now = new Date();

  // UTC start of today
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );

  // UTC end of today
  const endOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
  );

  const todayFilters = {
    ...baseFilters,
    tamperDatetime: {
      gte: startOfToday,
      lte: endOfToday,
    },
  };

  const todayOccurred = await prisma.tamper_events.count({
    where: todayFilters,
  });

  return { total, active, resolved, todayOccurred };
};

// Helper function to count unresolved tamper events using Prisma - OPTIMIZED
const getUnresolvedTamperEventsCount = async (baseFilters) => {
  // Simplified approach: Get all start events and check for corresponding end events
  // This is still better than the original N+1 approach
  const startEvents = await prisma.tamper_events.findMany({
    where: {
      ...baseFilters,
      tamperStatus: 0,
    },
    select: {
      id: true,
      meterId: true,
      tamperType: true,
      tamperDatetime: true,
    },
    take: 1000, // Limit for performance
  });

  if (startEvents.length === 0) return 0;

  // Get all end events for the same meters and tamper types
  const meterIds = [...new Set(startEvents.map((e) => e.meterId))];
  const tamperTypes = [...new Set(startEvents.map((e) => e.tamperType))];

  const endEvents = await prisma.tamper_events.findMany({
    where: {
      ...baseFilters,
      tamperStatus: 1,
      meterId: { in: meterIds },
      tamperType: { in: tamperTypes },
    },
    select: {
      meterId: true,
      tamperType: true,
      tamperDatetime: true,
    },
  });

  // Create a map of end events for quick lookup
  const endEventsMap = new Map();
  endEvents.forEach((event) => {
    const key = `${event.meterId}-${event.tamperType}`;
    if (!endEventsMap.has(key) || event.tamperDatetime > endEventsMap.get(key)) {
      endEventsMap.set(key, event.tamperDatetime);
    }
  });

  // Count unresolved events
  let unresolvedCount = 0;
  startEvents.forEach((startEvent) => {
    const key = `${startEvent.meterId}-${startEvent.tamperType}`;
    const latestEndTime = endEventsMap.get(key);

    if (!latestEndTime || latestEndTime <= startEvent.tamperDatetime) {
      unresolvedCount++;
    }
  });

  return unresolvedCount;
};

export const getHourlyTimelineData = async (filters = {}, options = { timezone: 'utc' }) => {
  const { timezone = 'utc' } = options;

  // Use provided date range or default to today
  let baseFilters = { ...filters };

  if (!filters.tamperDatetime) {
    // If no date range provided, default to today
    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
    );
    const endOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
    );

    baseFilters.tamperDatetime = {
      gte: startOfToday,
      lte: endOfToday,
    };
  }

  // Fetch only necessary fields
  const events = await prisma.tamper_events.findMany({
    where: baseFilters,
    select: {
      tamperDatetime: true,
      tamperStatus: true,
    },
  });

  // Prepare 24-hour buckets (0..23) to aggregate all events by hour
  const activeCounts = new Array(24).fill(0);
  const resolvedCounts = new Array(24).fill(0);

  // Populate buckets. Use UTC hours because DB timestamps are UTC.
  events.forEach((ev) => {
    const d = new Date(ev.tamperDatetime); // prisma usually returns a JS Date
    const hour = timezone === 'utc' ? d.getUTCHours() : d.getHours();
    if (ev.tamperStatus === 0) activeCounts[hour]++;
    else if (ev.tamperStatus === 1) resolvedCounts[hour]++;
  });

  const hours = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

  return {
    hours,
    series: [
      { name: 'Active', data: activeCounts },
      { name: 'Resolved', data: resolvedCounts },
    ],
  };
};

// Get daily timeline data for selected date range or last 30 days
export const getDailyTimelineData = async (filters = {}) => {
  // Use the provided date range if available, otherwise default to last 30 days
  let baseFilters = { ...filters };

  if (!filters.tamperDatetime) {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 29);
    startDate.setHours(0, 0, 0, 0);

    baseFilters.tamperDatetime = {
      gte: startDate,
      lte: endDate,
    };
  }

  // Get all events for the specified date range
  const events = await prisma.tamper_events.findMany({
    where: baseFilters,
    select: {
      tamperDatetime: true,
      tamperStatus: true,
    },
  });

  // Initialize daily data based on the date range
  const dailyData = {};
  const startDate = new Date(baseFilters.tamperDatetime.gte);
  const endDate = new Date(baseFilters.tamperDatetime.lte);
  const daysDiff = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

  for (let i = 0; i < daysDiff; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    date.setHours(0, 0, 0, 0);
    const dateKey = date.toISOString().split('T')[0];
    dailyData[dateKey] = { active: 0, resolved: 0 };
  }

  // Process events
  events.forEach((event) => {
    const eventDate = new Date(event.tamperDatetime);
    const dateKey = eventDate.toISOString().split('T')[0];
    if (dailyData[dateKey]) {
      if (event.tamperStatus === 0) {
        dailyData[dateKey].active++;
      } else if (event.tamperStatus === 1) {
        dailyData[dateKey].resolved++;
      }
    }
  });

  // Format data for chart
  const result = [];
  for (let i = 0; i < daysDiff; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    const dateKey = date.toISOString().split('T')[0];
    result.push({
      event_date: dateKey,
      active_count: dailyData[dateKey]?.active || 0,
      resolved_count: dailyData[dateKey]?.resolved || 0,
    });
  }

  // Format the result for the frontend
  const days = result.map((row) => {
    const date = new Date(row.event_date);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });

  const activeData = result.map((row) => parseInt(row.active_count));
  const resolvedData = result.map((row) => parseInt(row.resolved_count));

  const dailyResult = {
    days,
    series: [
      { name: 'Active', data: activeData },
      { name: 'Resolved', data: resolvedData },
    ],
  };

  return dailyResult;
};

// Get monthly timeline data for selected date range or last 12 months
export const getMonthlyTimelineData = async (filters = {}) => {
  // Use the provided date range if available, otherwise default to last 12 months
  let baseFilters = { ...filters };

  if (!filters.tamperDatetime) {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 12);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    baseFilters.tamperDatetime = {
      gte: startDate,
      lte: endDate,
    };
  }

  // Get all events for the specified date range
  const events = await prisma.tamper_events.findMany({
    where: baseFilters,
    select: {
      tamperDatetime: true,
      tamperStatus: true,
    },
  });

  // Initialize monthly data based on the date range
  const monthlyData = {};
  const startDate = new Date(baseFilters.tamperDatetime.gte);
  const endDate = new Date(baseFilters.tamperDatetime.lte);

  // Generate months between start and end date
  const currentDate = new Date(startDate);
  currentDate.setDate(1); // Start from first day of month

  while (currentDate <= endDate) {
    const monthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    monthlyData[monthKey] = { active: 0, resolved: 0 };
    currentDate.setMonth(currentDate.getMonth() + 1);
  }

  // Process events
  events.forEach((event) => {
    const eventDate = new Date(event.tamperDatetime);
    const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    if (monthlyData[monthKey]) {
      if (event.tamperStatus === 0) {
        monthlyData[monthKey].active++;
      } else if (event.tamperStatus === 1) {
        monthlyData[monthKey].resolved++;
      }
    }
  });

  // Format data for chart
  const result = [];
  const sortedMonthKeys = Object.keys(monthlyData).sort();

  sortedMonthKeys.forEach((monthKey) => {
    const [year, month] = monthKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    result.push({
      month_date: date,
      active_count: monthlyData[monthKey]?.active || 0,
      resolved_count: monthlyData[monthKey]?.resolved || 0,
    });
  });

  // Format the result for the frontend
  const months = result.map((row) => {
    const date = new Date(row.month_date);
    return date.toLocaleDateString('en-US', { month: 'short' });
  });

  const activeData = result.map((row) => parseInt(row.active_count));
  const resolvedData = result.map((row) => parseInt(row.resolved_count));

  return {
    months,
    series: [
      { name: 'Active', data: activeData },
      { name: 'Resolved', data: resolvedData },
    ],
  };
};

// Get tamper types distribution for pie chart using Prisma
export const getTamperTypesDistribution = async (filters = {}) => {
  // If no date range is specified, default to current month
  let baseFilters = { ...filters };

  if (!filters.tamperDatetime) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    baseFilters.tamperDatetime = {
      gte: startOfMonth,
      lte: endOfMonth,
    };
  }

  // Get tamper events with tamper type descriptions
  const events = await prisma.tamper_events.findMany({
    where: baseFilters,
    include: {
      tamper_code_desc: true,
    },
  });

  // Group by tamper type and count
  const typeCounts = {};
  events.forEach((event) => {
    const type = event.tamper_code_desc?.tamperDesc || 'Unknown';
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  });

  // Format for pie chart
  const pieData = Object.entries(typeCounts).map(([name, value]) => ({
    value,
    name,
    unit: 'events',
  }));

  // Calculate statistics
  const totalCount = pieData.reduce((sum, item) => sum + item.value, 0);
  const average = pieData.length > 0 ? Math.round(totalCount / pieData.length) : 0;

  return {
    pieData,
    totalCount,
    average,
    totalTypes: pieData.length,
  };
};

// Get top meters by alert count (all-time) using Prisma
export const getTopMetersByAlertCount = async (filters = {}, limit = 10) => {
  // Build base filters
  const baseFilters = { ...filters };

  // Get all tamper events with meter info
  const events = await prisma.tamper_events.findMany({
    where: baseFilters,
    include: {
      meters: true,
    },
  });

  // Group by meter and count alerts
  const meterCounts = {};
  events.forEach((event) => {
    const meterId = event.meterId;
    const meterNumber = event.meters?.meterNumber || 'Unknown';
    const dtrId = event.meters?.dtrId || 'Unknown';

    if (!meterCounts[meterId]) {
      meterCounts[meterId] = {
        meterNumber,
        dtrId,
        alertCount: 0,
        lastAlertTime: event.tamperDatetime,
      };
    }

    meterCounts[meterId].alertCount++;
    if (event.tamperDatetime > meterCounts[meterId].lastAlertTime) {
      meterCounts[meterId].lastAlertTime = event.tamperDatetime;
    }
  });

  // Convert to array and sort by alert count
  const sortedMeters = Object.values(meterCounts)
    .sort((a, b) => b.alertCount - a.alertCount)
    .slice(0, limit);

  // Format for activity log
  const activityLogData = sortedMeters.map((meter, index) => {
    const lastAlertTime = new Date(meter.lastAlertTime);
    const istTimestamp = lastAlertTime.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    return {
      id: index + 1,
      description: `${meter.meterNumber} - ${meter.dtrId}`,
      timestamp: istTimestamp,
      subText: `Alert Count: ${meter.alertCount} | Last Alert: ${getTimeAgo(lastAlertTime)}`,
      author: 'System',
      status: 'Active',
      alertCount: parseInt(meter.alertCount),
      meterId: meter.meterId,
      dtrId: meter.dtrId,
    };
  });

  return activityLogData;
};

// Helper function to calculate time ago
const getTimeAgo = (date) => {
  const now = new Date();
  const diffInMs = now - date;
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  if (diffInDays > 0) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  } else if (diffInHours > 0) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  } else if (diffInMinutes > 0) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  } else {
    return 'Just now';
  }
};

// Get meter suggestions for autocomplete using Prisma
export const getMeterSuggestions = async (searchTerm = '', limit = 10) => {
  const result = await prisma.meters.findMany({
    where: {
      meterNumber: {
        contains: searchTerm,
        mode: 'insensitive',
      },
    },
    select: {
      id: true,
      meterNumber: true,
      dtrId: true,
    },
    orderBy: {
      meterNumber: 'asc',
    },
    take: limit,
  });

  return result.map((row) => ({
    value: row.meterNumber,
    label: `${row.meterNumber} (DTR: ${row.dtrId})`,
    meterId: row.id,
    dtrId: row.dtrId,
  }));
};

// Get tamper type descriptions for dropdown using Prisma - with caching
export const getTamperTypeOptions = async () => {
  return getCachedData(
    'tamperTypeOptions',
    async () => {
      const result = await prisma.tamper_code_desc.findMany({
        select: {
          tamperCode: true,
          tamperDesc: true,
        },
        orderBy: {
          tamperCode: 'asc',
        },
      });

      return result.map((row) => ({
        value: row.tamperCode.toString(),
        label: row.tamperDesc,
      }));
    },
    10 * 60 * 1000
  ); // Cache for 10 minutes since this data rarely changes
};
