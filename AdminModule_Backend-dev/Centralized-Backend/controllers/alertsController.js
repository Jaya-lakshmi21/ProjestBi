// controllers/alertsController.js
import {
  findTamperEvents,
  getDailyTimelineData,
  getHourlyTimelineData,
  getMeterSuggestions,
  getMonthlyTimelineData,
  getTamperStats,
  getTamperTypeOptions,
  getTamperTypesDistribution,
  getTopMetersByAlertCount,
} from '../models/tamperEventModel.js';
import { calcDuration, calculateActiveDuration } from '../utils/dateUtils.js';
import { generateCacheKey, getOrSet } from '../utils/redisCache.js';
import { formatDateTimeDisplay } from '../utils/utils.js';
import ResponseUtils from '../utils/ResponseUtils.js';

// Utility function to parse dates from various formats safely
const parseDate = dateString => {
  if (!dateString || typeof dateString !== 'string') return null;
  const trimmed = dateString.trim();
  if (trimmed === '') return null;

  // ✅ Step 1: Clean up multiple date ranges
  // If it's an RFC string (contains 'GMT' or a weekday name), do NOT split
  if (!trimmed.includes('GMT') && trimmed.includes(',')) {
    // e.g. "01/10/2025,04/10/2025"
    const parts = trimmed
      .split(',')
      .map(d => d.trim())
      .filter(Boolean);
    if (parts.length > 1) {
      // This function should parse only one date, so return first part
      return parseDate(parts[0]);
    }
  }

  // ✅ Step 2: Prefer explicit slash formats first (to avoid US-centric native parsing)
  if (trimmed.includes('/')) {
    const [p1, p2, p3] = trimmed.split('/').map(x => x.trim());
    if (p1 && p2 && p3) {
      const n1 = parseInt(p1, 10);
      const n2 = parseInt(p2, 10);

      // Heuristic:
      // - If p2 > 12 -> interpret as DD/MM/YYYY (since month cannot be >12 if p2 were day)
      // - If p1 > 12 -> DD/MM/YYYY
      // - If both <= 12 -> default to DD/MM/YYYY for Indian locale
      const useDDMM = n2 > 12 || n1 > 12 || (n1 <= 12 && n2 <= 12);
      const day = useDDMM ? p1 : p2;
      const month = useDDMM ? p2 : p1;
      const year = p3;

      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}T00:00:00Z`;
      const parsedSlash = new Date(iso);
      if (!isNaN(parsedSlash)) {
        return parsedSlash;
      }
    }
  }

  // ✅ Step 3: Try parsing as native Date (works for RFC and ISO formats)
  const parsedNative = new Date(trimmed);
  if (!isNaN(parsedNative)) {
    return parsedNative;
  }

  console.warn(`❌ Unable to parse date: "${trimmed}"`);
  return null;
};

export const listTamperEvents = async (req, res) => {
  try {
    const { status, startDate, endDate, meterId, alertType } = req.query;
    const page = parseInt(req.query.page, 10) > 0 ? parseInt(req.query.page, 10) : 1;
    const pageSize = parseInt(req.query.pageSize, 10) > 0 ? parseInt(req.query.pageSize, 10) : 20;

    // Build filters for Prisma
    let filters = {};

    // NO STATUS FILTER by default - we'll handle filtering after fetching
    // This allows us to get both active and resolved events and then intelligently filter

    // Date range filter with validation
    // --- Date range filter with validation ---
    let parsedStartDate = null;
    let parsedEndDate = null;

    if (startDate || endDate) {
      filters.tamperDatetime = {};

      // ✅ Helper: Extract first/last date from comma-separated string safely
      const extractDateFromString = (raw, position = 'first') => {
        if (!raw || typeof raw !== 'string') return null;
        let str = raw.trim();
        if (str === '') return null;

        // Case 1: If it's RFC style ("Tue, 30 Sep 2025 18:30:00 GMT,Fri, 03 Oct 2025 18:30:00 GMT")
        if (str.includes('GMT') && str.includes(',')) {
          const parts = str
            .split('GMT,')
            .map(s => s.trim())
            .filter(Boolean);
          str =
            position === 'first'
              ? parts[0] + ' GMT'
              : parts[1]
                ? parts[1] + ' GMT'
                : parts[0] + ' GMT';
          return str;
        }

        // Case 2: If it's simple comma-separated ("01/10/2025,04/10/2025")
        if (str.includes(',') && !str.includes('GMT')) {
          const parts = str
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
          str = position === 'first' ? parts[0] : parts[1] || parts[0];
          return str;
        }

        // Otherwise, single date string
        return str;
      };

      // ✅ START DATE
      const startStr = extractDateFromString(startDate, 'first');
      parsedStartDate = parseDate(startStr);
      if (parsedStartDate) {
        parsedStartDate.setHours(0, 0, 0, 0);
        filters.tamperDatetime.gte = parsedStartDate;
      } else {
        console.warn(`Invalid start date: "${startDate}" → extracted "${startStr}"`);
      }

      // ✅ END DATE
      const endStr = extractDateFromString(endDate, 'last');
      parsedEndDate = parseDate(endStr);
      if (parsedEndDate) {
        parsedEndDate.setHours(23, 59, 59, 999);
        filters.tamperDatetime.lte = parsedEndDate;
      } else {
        console.warn(`Invalid end date: "${endDate}" → extracted "${endStr}"`);
      }

      // ✅ If both dates exist but are inverted, swap them
      if (filters.tamperDatetime && filters.tamperDatetime.gte && filters.tamperDatetime.lte) {
        if (filters.tamperDatetime.gte > filters.tamperDatetime.lte) {
          console.warn('Start date is after end date. Swapping the range.');
          const tmp = filters.tamperDatetime.gte;
          filters.tamperDatetime.gte = filters.tamperDatetime.lte;
          filters.tamperDatetime.lte = tmp;
        }
      }

      if (filters.tamperDatetime && Object.keys(filters.tamperDatetime).length === 0) {
        delete filters.tamperDatetime;
      }
    } else {
      // Default to current month if no date range is provided
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      startOfMonth.setHours(0, 0, 0, 0);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      endOfMonth.setHours(23, 59, 59, 999);

      parsedStartDate = startOfMonth;
      parsedEndDate = endOfMonth;

      filters.tamperDatetime = {
        gte: startOfMonth,
        lte: endOfMonth,
      };
    }

    // Meter ID filter
    if (meterId && meterId.trim()) {
      // Use correct Prisma relation filter for 1:1/optional relation
      filters.meters = {
        is: {
          meterNumber: {
            contains: meterId,
            mode: 'insensitive',
          },
        },
      };
    }

    // Tamper type filter
    if (alertType && alertType !== 'all') {
      // Handle if alertType is an object (extract value property)
      let actualAlertType = alertType;
      if (typeof alertType === 'object' && alertType !== null) {
        actualAlertType = alertType.value || alertType.target?.value || alertType.toString();
      }

      const parsedAlertType = parseInt(actualAlertType);
      if (!isNaN(parsedAlertType)) {
        filters.tamperType = parsedAlertType;
      } else {
        console.warn(
          `Invalid alert type provided: ${alertType} -> extracted as: ${actualAlertType}`
        );
      }
    }

    // Build filter for hourly timeline and top meters (always use date range)
    const hourlyFilters = { ...filters };

    // Ensure hourly timeline uses the same date range as the main query
    if (parsedStartDate && parsedEndDate) {
      hourlyFilters.tamperDatetime = {
        gte: parsedStartDate,
        lte: parsedEndDate,
      };
    }

    // Build filter for daily timeline - always show last 30 days
    const dailyFilters = { ...filters };
    const now = new Date();
    const last30DaysStart = new Date(now);
    last30DaysStart.setDate(last30DaysStart.getDate() - 29); // Last 30 days including today
    last30DaysStart.setHours(0, 0, 0, 0);
    const last30DaysEnd = new Date(now);
    last30DaysEnd.setHours(23, 59, 59, 999);

    dailyFilters.tamperDatetime = {
      gte: last30DaysStart,
      lte: last30DaysEnd,
    };

    // Cache key with all filter parameters (2 minutes TTL for alerts)
    const cacheKey = generateCacheKey('alerts:tamper-events', {
      status,
      startDate,
      endDate,
      meterId,
      alertType,
    });

    const cachedData = await getOrSet(
      cacheKey,
      async () => {
        const [
          allEvents,
          stats,
          hourlyTimelineData,
          dailyTimelineData,
          monthlyTimelineData,
          tamperTypesData,
          topMetersData,
        ] = await Promise.all([
          findTamperEvents(filters),
          getTamperStats(filters),
          getHourlyTimelineData(hourlyFilters), // Use filtered date range
          getDailyTimelineData(dailyFilters), // Always use last 30 days
          getMonthlyTimelineData(filters),
          getTamperTypesDistribution(filters),
          getTopMetersByAlertCount(hourlyFilters, 10), // Use filtered date range for top meters too
        ]);

        return {
          allEvents,
          stats,
          hourlyTimelineData,
          dailyTimelineData,
          monthlyTimelineData,
          tamperTypesData,
          topMetersData,
        };
      },
      120
    ); // Cache for 2 minutes

    const {
      allEvents,
      stats,
      hourlyTimelineData,
      dailyTimelineData,
      monthlyTimelineData,
      tamperTypesData,
      topMetersData,
    } = cachedData;

    // Separate active and resolved events
    const activeEvents = allEvents.filter(e => e.tamperStatus === 0);
    const resolvedEvents = allEvents.filter(e => e.tamperStatus === 1);

    console.log(
      `📊 Total events: ${allEvents.length}, Active: ${activeEvents.length}, Resolved: ${resolvedEvents.length}`
    );

    // Build a map: key = meterId-tamperType, value = array of all events (sorted by time)
    const eventPairs = new Map();

    // Add all events to the map
    [...activeEvents, ...resolvedEvents].forEach(event => {
      const key = `${event.meterId}-${event.tamperType}`;
      if (!eventPairs.has(key)) {
        eventPairs.set(key, []);
      }
      eventPairs.get(key).push(event);
    });

    // Process each meter-tamper combination to create paired events
    const finalEvents = [];

    eventPairs.forEach((eventsArray, key) => {
      // Sort by tamperDatetime ascending (oldest first)
      eventsArray.sort((a, b) => new Date(a.tamperDatetime) - new Date(b.tamperDatetime));

      // Separate into active and resolved for this specific meter-tamper combo
      const activeList = eventsArray.filter(e => e.tamperStatus === 0);
      const resolvedList = eventsArray.filter(e => e.tamperStatus === 1);

      // Track which active events have been paired
      const pairedActiveIndices = new Set();

      // First, pair each resolved event with its corresponding active event
      resolvedList.forEach(resolvedEvent => {
        // Find the closest active event that occurred BEFORE this resolution
        let matchingActiveEvent = null;
        let matchingIndex = -1;

        for (let i = activeList.length - 1; i >= 0; i--) {
          if (pairedActiveIndices.has(i)) continue; // Already paired

          const activeEvent = activeList[i];
          if (new Date(activeEvent.tamperDatetime) <= new Date(resolvedEvent.tamperDatetime)) {
            matchingActiveEvent = activeEvent;
            matchingIndex = i;
            break; // Take the latest active event before resolution
          }
        }

        if (matchingActiveEvent) {
          // Create a paired resolved event
          finalEvents.push({
            ...matchingActiveEvent, // Keep all active event data
            occurredOn: matchingActiveEvent.tamperDatetime, // When it started
            resolvedOn: resolvedEvent.tamperDatetime, // When it resolved
            status: 'Resolved',
            tamperStatus: 1,
            updatedAt: resolvedEvent.updatedAt || resolvedEvent.tamperDatetime,
          });
          pairedActiveIndices.add(matchingIndex); // Mark as paired
        }
      });

      // Add all unpaired active events (still unresolved)
      activeList.forEach((activeEvent, index) => {
        if (!pairedActiveIndices.has(index)) {
          finalEvents.push({
            ...activeEvent,
            occurredOn: activeEvent.tamperDatetime, // When it started
            resolvedOn: null,
            status: 'Active',
            tamperStatus: 0,
            updatedAt: activeEvent.updatedAt,
          });
        }
      });
    });

    console.log(`✅ Created ${finalEvents.length} paired events`);

    // Sort by occurred time descending (most recent first)
    finalEvents.sort((a, b) => new Date(b.occurredOn) - new Date(a.occurredOn));

    // Format for frontend table
    const formattedEventsAll = finalEvents.map((e, index) => {
      const isResolved = e.status === 'Resolved';

      // ✅ Format occurredOn using formatDateTimeDisplay (same as DTR table)
      const occurredOn = e.occurredOn ? formatDateTimeDisplay(e.occurredOn) : null;

      // Duration calculation:
      // - Resolved: from occurredOn (start time) to resolvedOn (end time)
      // - Active: from occurredOn (start time) to now (calculates ongoing duration)
      let duration;

      if (isResolved && e.resolvedOn) {
        duration = calcDuration(e.occurredOn, e.resolvedOn);
      } else {
        // For active events: calculate from start to now using helper function from dateUtils
        duration = calculateActiveDuration(e.occurredOn);
      }

      return {
        sNo: index + 1,
        dtrId: e.meters?.dtrId || 'N/A',
        meter: e.meters?.meterNumber || 'N/A',
        tamperType: e.tamper_code_desc?.tamperDesc || `Code ${e.tamperType}`,
        occurredOn: occurredOn, // Always the START time (formatted: "10 Oct 2025 02:30:45 PM")
        status: e.status,
        duration: duration, // For active: ongoing duration from start to now
        tamperDatetime: e.occurredOn, // Raw timestamp for frontend if needed
        updatedAt: e.resolvedOn || new Date(), // End time (or now if active)
        tamperStatus: e.tamperStatus,
      };
    });

    // Apply pagination
    const totalCount = formattedEventsAll.length;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;
    const formattedEvents = formattedEventsAll.slice(startIndex, startIndex + pageSize);

    // Map stats keys to match frontend dummy object
    const formattedStats = {
      totalAlerts: stats.total.toString(),
      activeAlerts: stats.active.toString(),
      resolvedAlerts: stats.resolved.toString(),
      todayOccurred: stats.todayOccurred.toString(),
    };

    return ResponseUtils.sendSuccess(res, {
      data: {
        stats: formattedStats,
        events: formattedEvents,
        timelineData: hourlyTimelineData,
        dailyTimelineData: dailyTimelineData,
        monthlyTimelineData: monthlyTimelineData,
        tamperTypesData: tamperTypesData,
        topMetersData: topMetersData,
      },
      meta: {
        pagination: {
          currentPage: page,
          pageSize: pageSize,
          totalCount: totalCount,
          totalPages: totalPages,
        },
      },
      message: 'Tamper events retrieved successfully',
    });
  } catch (err) {
    console.error(err);
    return ResponseUtils.handleControllerError(err, res, 'List Tamper Events');
  }
};

// Get meter suggestions for autocomplete
export const getMeterSuggestionsController = async (req, res) => {
  try {
    const { search = '', limit = 10 } = req.query;
    // Cache meter suggestions (5 minutes TTL - static data)
    const cacheKey = generateCacheKey('alerts:meter-suggestions', { search, limit });
    const suggestions = await getOrSet(
      cacheKey,
      async () => {
        return await getMeterSuggestions(search, parseInt(limit));
      },
      300
    ); // Cache for 5 minutes
    return ResponseUtils.sendSuccess(res, {
      data: suggestions,
      message: 'Meter suggestions retrieved successfully',
    });
  } catch (err) {
    console.error(err);
    return ResponseUtils.handleControllerError(err, res, 'Get Meter Suggestions');
  }
};

// Get tamper type options for dropdown
export const getTamperTypeOptionsController = async (req, res) => {
  try {
    // Cache tamper type options (30 minutes TTL - very static data)
    const cacheKey = generateCacheKey('alerts:tamper-type-options');
    const options = await getOrSet(
      cacheKey,
      async () => {
        return await getTamperTypeOptions();
      },
      1800
    ); // Cache for 30 minutes
    return ResponseUtils.sendSuccess(res, {
      data: options,
      message: 'Tamper type options retrieved successfully',
    });
  } catch (err) {
    console.error(err);
    return ResponseUtils.handleControllerError(err, res, 'Get Tamper Type Options');
  }
};

