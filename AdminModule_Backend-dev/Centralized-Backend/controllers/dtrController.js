import DTRDB from '../models/DTRDB.js';
import {
  getDateTime,
  getDateInYMDFormat,
  getDateInMYFormat,
  fillMissingDatesDyno,
  formatDbTimestampHumanReadable,
} from '../utils/utils.js';
import prisma from '../config/prisma.js';
import {
  getCommCountByMeters,
  getMeterIdsByLocation,
  getCommunicatingMeterIdsByMeters,
} from '../models/CommCountDB.js';
import LocationDB from '../models/LocationDB.js';
import { calcDuration, calculateActiveDuration } from '../utils/dateUtils.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import { getOrSet, generateCacheKey } from '../utils/redisCache.js';

// Get DTR filter options for dropdown selections
export const getDTRFilterOptions = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    // Cache filter options (30 minutes TTL - static data)
    const cacheKey = generateCacheKey('dtr:filter-options');
    const result = await getOrSet(
      cacheKey,
      async () => {
        const locations = await prisma.locations.findMany({
          select: { id: true, name: true, code: true },
        });

        const dtrStatuses = ['Active', 'Inactive', 'Maintenance', 'Fault'];
        const dtrCapacities = [
          '100 KVA',
          '200 KVA',
          '315 KVA',
          '400 KVA',
          '500 KVA',
          '630 KVA',
          '1000 KVA',
        ];

        return {
          locations,
          statuses: dtrStatuses,
          capacities: dtrCapacities,
        };
      },
      1800
    ); // Cache for 30 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'DTR filter options fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getDTRFilterOptions', traceId);
  }
};

export const getDTRTable = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { page, pageSize, search, status, locationId } = req.query;
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;

    let effectiveLocationId = undefined;
    if (userRole !== 'ADMIN') {
      effectiveLocationId = userLocationId || (locationId ? parseInt(locationId) : undefined);
    }

    // Cache key for DTR table (2 minutes TTL)
    const cacheKey = generateCacheKey('dtr:table', {
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 10,
      search: search || '',
      status: status || undefined,
      locationId: effectiveLocationId,
    });

    const cachedResult = await getOrSet(
      cacheKey,
      async () => {
        const result = await DTRDB.getDTRTable({
          page: page ? parseInt(page) : 1,
          pageSize: pageSize ? parseInt(pageSize) : 10,
          search: search || '',
          status: status || undefined,
          locationId: effectiveLocationId,
        });

        const mappedData = result.data.map((dtr, index) => ({
          sNo: (result.page - 1) * result.pageSize + index + 1,
          dtrId: dtr.dtrNumber || 'NA',
          dtrName: dtr.serialNumber || 'NA',
          feedersCount: dtr.feedersCount || 0,
          city: dtr.locations?.name || 'NA',
          meterLocation: `${dtr.locations?.latitude}, ${dtr.locations?.longitude}`,
          commStatus: dtr.status || 'NA',
          lastCommunication: dtr.lastCommunication
            ? formatDbTimestampHumanReadable(dtr.lastCommunication)
            : 'NA',
          tamperCode: dtr.latestTamperEvent?.tamperCode || null,
          tamperTypeDescription: dtr.latestTamperEvent?.tamperTypeDescription || null,
          tamperDatetime: dtr.latestTamperEvent?.tamperDatetime
            ? formatDbTimestampHumanReadable(dtr.latestTamperEvent.tamperDatetime)
            : null,
          tamperStatus:
            dtr.latestTamperEvent?.tamperStatus !== undefined
              ? dtr.latestTamperEvent.tamperStatus === 0
                ? 'Active'
                : 'Resolved'
              : null,
          hasTamperEvent: !!dtr.latestTamperEvent,
        }));

        const paginationMeta = ResponseUtils.paginationMeta({
          currentPage: result.page,
          pageSize: result.pageSize,
          totalCount: result.total,
        });

        return {
          data: mappedData,
          meta: {
            ...paginationMeta,
            userLocation: userLocationId,
            userRole: userRole,
            filteredByLocation: !!effectiveLocationId,
          },
        };
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: cachedResult.data,
      meta: cachedResult.meta,
      message: 'DTR table fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getDTRTable', traceId);
  }
};

export const getFeedersForDTR = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;

    if (!dtrId || dtrId === 'stats' || dtrId === 'alerts') {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_DTR_ID',
        message: 'Invalid DTR ID provided',
        details: `DTR ID "${dtrId}" is not valid. Expected a numeric ID or DTR number.`,
        hint: 'Please provide a valid DTR ID or number',
        traceId,
      });
    }

    const feedersData = await DTRDB.getFeedersForDTR(dtrId);

    const mappedFeeders = feedersData.feeders.map((feeder, index) => ({
      sNo: index + 1,
      feederId: feeder.id,
      meterNumber: feeder.meterNumber || 'NA',
      serialNumber: feeder.serialNumber || 'NA',
      manufacturer: feeder.manufacturer || 'NA',
      model: feeder.model || 'NA',
      type: feeder.type || 'NA',
      phase: feeder.phase || 'NA',
      status: feeder.status || 'NA',
      location: feeder.location ? feeder.location.name : 'NA',
      city: feeder.location ? feeder.location.city : 'NA',
      latitude: feeder.location ? feeder.location.latitude : null,
      longitude: feeder.location ? feeder.location.longitude : null,
    }));

    const mappedDtr = {
      dtrId: feedersData.dtr.id,
      dtrNumber: feedersData.dtr.dtrNumber || 'NA',
      serialNumber: feedersData.dtr.serialNumber || 'NA',
      manufacturer: feedersData.dtr.manufacturer || 'NA',
      model: feedersData.dtr.model || 'NA',
      capacity: feedersData.dtr.capacity || 0,
      loadPercentage: feedersData.dtr.loadPercentage || 0,
      status: feedersData.dtr.status || 'NA',
      lastCommunication: feedersData.dtr.lastCommunication || null,
    };

    const locationHierarchy =
      feedersData.feeders.length > 0 && feedersData.feeders[0].location
        ? feedersData.feeders[0].location.hierarchy || []
        : [];

    return ResponseUtils.sendSuccess(res, {
      data: {
        dtr: mappedDtr,
        feeders: mappedFeeders,
        totalFeeders: mappedFeeders.length,
        locationHierarchy,
      },
      message: 'Feeders fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getFeedersForDTR', traceId);
  }
};

export const getDTRAlerts = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;
    const locationIdForFilter = userRole !== 'ADMIN' ? userLocationId || null : null;

    const alerts = await DTRDB.getDTRAlerts(locationIdForFilter);
    const limitedAlerts = alerts.slice(0, 10);

    const mappedAlerts = limitedAlerts.map((alert, index) => {
      let alertType = alert.abnormalitytype || alert.type || alert.message || 'NA';

      if (alertType && alertType.includes(',')) {
        alertType = alertType.split(',')[0].trim();
      }

      if (alertType && alertType !== 'NA') {
        alertType = alertType
          .replace(/^HT\s+Fuse\s+Blown\s*\([^)]+\)/i, 'HT Fuse Blown')
          .replace(/^\s+|\s+$/g, '')
          .replace(/^,\s*/, '')
          .replace(/,\s*$/, '');

        if (!alertType || alertType.trim() === '') {
          alertType = 'Abnormality Detected';
        }
      }
      const isResolved = alert.status === 'resolved';
      let duration;

      if (isResolved) {
        // For resolved events: use calcDuration from start to end
        duration = calcDuration(alert.createdat, new Date());
      } else {
        // For active events: calculate from start to now using helper function
        duration = calculateActiveDuration(alert.createdat);
      }

      return {
        sNo: index + 1,
        alertId: alert.id || 'NA',
        type: alertType,
        feederName:
          alert.meternumber || alert.meters?.meterNumber || alert.meters?.serialNumber || 'N/A',
        occuredOn: alert.createdat
          ? new Date(alert.createdat).toISOString().replace('T', ' ').substring(0, 19)
          : 'NA',
        status: alert.status || 'NA',
        dtrNumber: alert.dtrnumber || alert.meters?.dtrs?.dtrNumber || 'N/A',
        duration: duration,
      };
    });

    return ResponseUtils.sendSuccess(res, {
      data: mappedAlerts,
      meta: {
        userLocation: userLocationId,
        userRole,
        filteredByLocation: !!locationIdForFilter,
      },
      message: 'DTR alerts fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getDTRAlerts', traceId);
  }
};

export const getDTRAlertsTrends = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { timeRange = 'monthly' } = req.query;
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;

    const validTimeRanges = ['daily', 'weekly', 'monthly'];
    if (!validTimeRanges.includes(timeRange)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_TIME_RANGE',
        message: 'Invalid timeRange parameter',
        details: `timeRange must be one of: ${validTimeRanges.join(', ')}`,
        hint: 'Please use daily, weekly, or monthly',
        traceId,
      });
    }

    const locationIdForFilter = userRole !== 'ADMIN' ? userLocationId || null : null;
    const trends = await DTRDB.getDTRAlertsTrends(locationIdForFilter, timeRange);

    return ResponseUtils.sendSuccess(res, {
      data: trends,
      meta: {
        userLocation: userLocationId,
        userRole,
        filteredByLocation: !!locationIdForFilter,
        timeRange,
      },
      message: 'DTR alerts trends fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getDTRAlertsTrends', traceId);
  }
};

export const getFeederStats = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const stats = await DTRDB.getFeederStats(dtrId);

    return ResponseUtils.sendSuccess(res, {
      data: stats,
      message: 'Feeder stats fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getFeederStats', traceId);
  }
};

export const getInstantaneousStats = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const { feederId } = req.query;
    const stats = await DTRDB.getInstantaneousStats(dtrId, feederId || null);

    return ResponseUtils.sendSuccess(res, {
      data: stats,
      message: 'Instantaneous stats fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getInstantaneousStats', traceId);
  }
};

export const getConsolidatedDTRStats = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { hierarchyId } = req.query;
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;

    const hierarchyIdNumber = hierarchyId ? Number(hierarchyId) : null;
    const locationIdForFilter = userRole !== 'ADMIN' ? userLocationId || null : null;

    const stats = await DTRDB.getConsolidatedDTRStats(locationIdForFilter, hierarchyIdNumber);

    return ResponseUtils.sendSuccess(res, {
      data: stats,
      meta: {
        userLocation: userLocationId,
        userRole,
        filteredByLocation: !!locationIdForFilter,
      },
      message: 'Consolidated DTR stats fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getConsolidatedDTRStats', traceId);
  }
};

export const getDTRConsumptionAnalytics = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const { feederId } = req.query;

    const [consumptionOnDaily, consumptionOnMonthly] = await Promise.all([
      DTRDB.getDTRConsumptionAnalytics(dtrId, 'daily', feederId || null),
      DTRDB.getDTRConsumptionAnalytics(dtrId, 'monthly', feederId || null),
    ]);

    const { dailyXAxisData, dailySums } = consumptionOnDaily.reduce(
      (accumulator, item) => {
        accumulator.dailyXAxisData.push(item.consumption_date);
        accumulator.dailySums.push((item.total_kwh || 0).toFixed(2));
        return accumulator;
      },
      { dailyXAxisData: [], dailySums: [] }
    );

    const daily = fillMissingDatesDyno(dailyXAxisData, dailySums, 'DD MMM, YYYY', 'day');

    const { monthlyXAxisData, monthlySums } = consumptionOnMonthly.reduce(
      (accumulator, item) => {
        accumulator.monthlyXAxisData.push(getDateInMYFormat(item.consumption_date));
        accumulator.monthlySums.push((item.total_kwh || 0).toFixed(2));
        return accumulator;
      },
      { monthlyXAxisData: [], monthlySums: [] }
    );

    const monthly = fillMissingDatesDyno(monthlyXAxisData, monthlySums, 'DD MMM, YYYY', 'month');

    const latestDaily =
      consumptionOnDaily.length > 0 ? consumptionOnDaily[consumptionOnDaily.length - 1] : null;
    const latestMonthly =
      consumptionOnMonthly.length > 0
        ? consumptionOnMonthly[consumptionOnMonthly.length - 1]
        : null;

    const dailyData = {
      xAxisData: daily.dates,
      sums: daily.values,
      totalKwh: latestDaily?.total_kwh || 0,
      totalKvah: latestDaily?.total_kvah || 0,
      totalKvarh: latestDaily?.total_kvarh || 0,
    };

    const monthlyData = {
      xAxisData: monthly.dates,
      sums: monthly.values,
      totalKwh: latestMonthly?.total_kwh || 0,
      totalKvah: latestMonthly?.total_kvah || 0,
      totalKvarh: latestMonthly?.total_kvarh || 0,
    };

    return ResponseUtils.sendSuccess(res, {
      data: { dailyData, monthlyData },
      message: 'DTR consumption analytics fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getDTRConsumptionAnalytics', traceId);
  }
};

export const getIndividualDTRAlerts = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const { page, pageSize } = req.query;

    const pageNumber = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
    const pageSizeNumber = parseInt(pageSize, 10) > 0 ? parseInt(pageSize, 10) : 10;

    const result = await DTRDB.getIndividualDTRAlerts(dtrId, pageNumber, pageSizeNumber);

    const isResolved = alert.status === 'End' || alert.isResolved;
    let duration;

    if (isResolved && alert.resolvedAt) {
      // For resolved events: from start to resolved time
      duration = calcDuration(alert.createdAt, alert.resolvedAt);
    } else {
      // For active events: calculate from start to now using helper function
      duration = calculateActiveDuration(alert.createdAt);
    }

    const mappedAlerts = result.data.map((alert, index) => ({
      sNo: (pageNumber - 1) * pageSizeNumber + (index + 1),
      alertId: alert.id || 'NA',
      type: alert.abnormalityType || alert.type || 'NA',
      feederName:
        alert.meterNumber || alert.meters?.meterNumber || alert.meters?.serialNumber || 'N/A',
      occuredOn: alert.createdAt
        ? new Date(alert.createdAt).toISOString().replace('T', ' ').substring(0, 19)
        : 'NA',
      status: alert.status || 'NA',
      duration: duration,
    }));

    const paginationMeta = ResponseUtils.paginationMeta({
      currentPage: pageNumber,
      pageSize: pageSizeNumber,
      totalCount: result.total,
    });

    return ResponseUtils.sendSuccess(res, {
      data: mappedAlerts,
      meta: paginationMeta,
      message: 'Individual DTR alerts fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getIndividualDTRAlerts', traceId);
  }
};

export const getKVAMetrics = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const { feederId } = req.query;

    const [dailyKvaData, monthlyKvaData] = await Promise.all([
      DTRDB.getKVAMetrics(dtrId, 'daily', feederId || null),
      DTRDB.getKVAMetrics(dtrId, 'monthly', feederId || null),
    ]);

    const { dailyXAxisData, dailySums } = dailyKvaData.readings.reduce(
      (accumulator, item) => {
        accumulator.dailyXAxisData.push(item.kva_date);
        accumulator.dailySums.push((item.total_kva || 0).toFixed(2));
        return accumulator;
      },
      { dailyXAxisData: [], dailySums: [] }
    );

    const daily = fillMissingDatesDyno(dailyXAxisData, dailySums, 'DD MMM, YYYY', 'day');

    const { monthlyXAxisData, monthlySums } = monthlyKvaData.readings.reduce(
      (accumulator, item) => {
        accumulator.monthlyXAxisData.push(getDateInMYFormat(item.kva_date));
        accumulator.monthlySums.push((item.total_kva || 0).toFixed(2));
        return accumulator;
      },
      { monthlyXAxisData: [], monthlySums: [] }
    );

    const monthly = fillMissingDatesDyno(monthlyXAxisData, monthlySums, 'DD MMM, YYYY', 'month');

    return ResponseUtils.sendSuccess(res, {
      data: {
        dailyData: {
          xAxisData: daily.dates,
          sums: daily.values,
        },
        monthlyData: {
          xAxisData: monthly.dates,
          sums: monthly.values,
        },
        capacityInfo: {
          dtrCapacity: dailyKvaData.dtrCapacity,
          feederCapacity: dailyKvaData.feederCapacity,
          feederCount: dailyKvaData.feederCount,
        },
        highestKVA: {
          daily: dailyKvaData.highestKVA,
          monthly: monthlyKvaData.highestKVA,
        },
        thresholdValue: dailyKvaData.thresholdValue,
        overloadThreshold: dailyKvaData.overloadThreshold,
        underloadThreshold: dailyKvaData.underloadThreshold,
      },
      message: 'DTR kVA metrics fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getKVAMetrics', traceId);
  }
};

export const updateDTRStatus = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { dtrId } = req.params;
    const { status } = req.body;

    const fieldErrors = [];
    if (!dtrId) {
      fieldErrors.push({ field: 'dtrId', message: 'DTR ID is required' });
    }
    if (!status) {
      fieldErrors.push({ field: 'status', message: 'Status is required' });
    }

    if (fieldErrors.length > 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        fieldErrors,
        hint: 'Please provide all required fields',
        traceId,
      });
    }

    const validStatuses = ['active', 'inactive'];
    if (!validStatuses.includes(status.toLowerCase())) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_STATUS',
        message: 'Invalid status value',
        details: `Status must be either 'active' or 'inactive'`,
        hint: 'Please provide a valid status value',
        traceId,
      });
    }

    const result = await DTRDB.updateDTRStatus(dtrId, status);

    if (result.success) {
      return ResponseUtils.sendSuccess(res, {
        data: {
          dtrId: result.data.id,
          dtrNumber: result.data.dtrNumber,
          serialNumber: result.data.serialNumber,
          status: result.data.status,
          updatedAt: result.data.updatedAt,
        },
        message: result.message,
        traceId,
      });
    } else {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'UPDATE_FAILED',
        message: result.message,
        details: result.error,
        traceId,
      });
    }
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'updateDTRStatus', traceId);
  }
};

export const getCommCount = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const userRole = req.user?.accessLevel;
    const locationId = req.user?.locationId;
    const { hierarchyId, details, type, page, pageSize, search } = req.query;

    let userMeterIds = [];

    if (!req.user) {
      const allMeters = await prisma.meters.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true },
      });
      userMeterIds = allMeters.map(meter => meter.id);
    } else if (userRole === 'ADMIN') {
      if (hierarchyId) {
        userMeterIds = await DTRDB.getMetersByHierarchyId(parseInt(hierarchyId));
      } else {
        const allMeters = await prisma.meters.findMany({
          where: { status: 'ACTIVE' },
          select: { id: true },
        });
        userMeterIds = allMeters.map(meter => meter.id);
      }
    } else if (locationId) {
      userMeterIds = await getMeterIdsByLocation(locationId);
    } else {
      userMeterIds = req.user?.meterIds || [];
    }

    if (userMeterIds.length === 0) {
      const emptyData =
        details === 'true'
          ? []
          : [
              { name: 'Communicating', value: 0, meterNumbers: [] },
              { name: 'Non-Communicating', value: 0, meterNumbers: [] },
            ];

      const emptyMeta =
        details === 'true'
          ? {
              pagination: {
                currentPage: 1,
                totalPages: 0,
                totalCount: 0,
                pageSize: 10,
                hasNextPage: false,
                hasPrevPage: false,
              },
              filteredByLocation: !!locationId,
            }
          : { filteredByLocation: !!locationId };

      return ResponseUtils.sendSuccess(res, {
        data: emptyData,
        meta: emptyMeta,
        message: 'No meters assigned to the user',
        traceId,
      });
    }

    const today = new Date().toISOString().split('T')[0];
    const counts = await getCommCountByMeters(userMeterIds, today);

    const { meterIds: communicatingMeterIds } = await getCommunicatingMeterIdsByMeters(
      userMeterIds,
      today
    );

    const communicatingMeterSet = new Set(communicatingMeterIds);
    const nonCommunicatingMeterIds = userMeterIds.filter(id => !communicatingMeterSet.has(id));

    if (details === 'true') {
      const targetMeterIds =
        type === 'communicating'
          ? communicatingMeterIds
          : type === 'non-communicating'
            ? nonCommunicatingMeterIds
            : userMeterIds;

      const result = await DTRDB.getMetersByIdsDetailed(
        targetMeterIds,
        page ? parseInt(page) : 1,
        pageSize ? parseInt(pageSize) : 20
      );

      const paginationMeta = ResponseUtils.paginationMeta({
        currentPage: result.page,
        pageSize: result.pageSize,
        totalCount: result.total,
      });

      const meterTypeMessage =
        type === 'communicating'
          ? 'Communicating'
          : type === 'non-communicating'
            ? 'Non-communicating'
            : 'All';

      return ResponseUtils.sendSuccess(res, {
        data: result.data,
        meta: paginationMeta,
        message: `${meterTypeMessage} meters fetched successfully`,
        traceId,
      });
    }

    const [communicatingMeters, nonCommunicatingMeters] = await Promise.all([
      prisma.meters.findMany({
        where: { id: { in: communicatingMeterIds } },
        select: { meterNumber: true, serialNumber: true },
      }),
      prisma.meters.findMany({
        where: { id: { in: nonCommunicatingMeterIds } },
        select: { meterNumber: true, serialNumber: true },
      }),
    ]);

    const communicatingMeterNumbers = communicatingMeters.map(
      meter => meter.meterNumber || meter.serialNumber || 'N/A'
    );

    const nonCommunicatingMeterNumbers = nonCommunicatingMeters.map(
      meter => meter.meterNumber || meter.serialNumber || 'N/A'
    );

    return ResponseUtils.sendSuccess(res, {
      data: [
        {
          name: 'Communicating',
          value: counts.communicatingCount,
          meterNumbers: communicatingMeterNumbers,
        },
        {
          name: 'Non-Communicating',
          value: counts.nonCommunicatingCount,
          meterNumbers: nonCommunicatingMeterNumbers,
        },
      ],
      meta: { filteredByLocation: !!locationId },
      message: 'Meter communication status retrieved successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getCommCount', traceId);
  }
};

export const getFilterOptions = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { parentId, locationTypeId } = req.query;
    const locationDb = new LocationDB();
    const locations = await locationDb.getFilterOptions(parentId, locationTypeId);

    return ResponseUtils.sendSuccess(res, {
      data: locations,
      message: 'Filter options fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getFilterOptions', traceId);
  }
};

export const getAllMetersData = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { page, pageSize, search, locationId, hierarchyId } = req.query;
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;

    const effectiveLocationId =
      userRole !== 'ADMIN'
        ? userLocationId || (locationId ? parseInt(locationId) : undefined)
        : undefined;

    const result = await DTRDB.getAllMetersData({
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20,
      search: search || '',
      locationId: effectiveLocationId,
      hierarchyId: hierarchyId ? parseInt(hierarchyId) : undefined,
    });

    const paginationMeta = ResponseUtils.paginationMeta({
      currentPage: result.page,
      pageSize: result.pageSize,
      totalCount: result.total,
    });

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        ...paginationMeta,
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'All meters data fetched successfully',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getAllMetersData', traceId);
  }
};

export const searchDTRs = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { query } = req.query;

    if (!query || query.length < 2) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_SEARCH_QUERY',
        message: 'Search query must be at least 2 characters long',
        hint: 'Please provide a search query with minimum 2 characters',
        traceId,
      });
    }

    const searchResults = await DTRDB.searchDTRs(query);

    return ResponseUtils.sendSuccess(res, {
      data: searchResults,
      message: searchResults.length > 0 ? 'Search results found' : 'No results found',
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'searchDTRs', traceId);
  }
};

export const getUnifiedDTRData = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;
  try {
    const { type, page, pageSize, search, locationId, hierarchyId, date } = req.query;
    const userRole = req.user?.accessLevel;
    const userLocationId = req.user?.locationId;

    if (!type) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'MISSING_TYPE',
        message: 'Type parameter is required',
        hint: 'Please provide a valid type parameter (e.g., total-dtrs, fuse-blown, etc.)',
        traceId,
      });
    }

    const validTypes = [
      'total-dtrs',
      'total-lt-feeders',
      'communicating-meters',
      'non-communicating-meters',
      'fuse-blown',
      'overloaded-feeders',
      'underloaded-feeders',
      'lt-fuse-blown',
      'ht-fuse-blown',
      'unbalanced-dtrs',
      'power-failure-feeders',
    ];

    if (!validTypes.includes(type)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_TYPE',
        message: 'Invalid type parameter',
        details: `Type must be one of: ${validTypes.join(', ')}`,
        hint: 'Please provide a valid type from the supported list',
        traceId,
      });
    }

    const effectiveLocationId =
      userRole !== 'ADMIN'
        ? userLocationId || (locationId ? parseInt(locationId) : undefined)
        : undefined;

    const pageNumber = page ? parseInt(page) : 1;
    const pageSizeNumber = pageSize ? parseInt(pageSize) : 20;
    const searchTerm = search || '';

    let targetMeterIds = null;
    let message = 'Data fetched successfully';

    if (type === 'communicating-meters' || type === 'non-communicating-meters') {
      const scopedMeters = await prisma.meters.findMany({
        where: effectiveLocationId ? { locationId: effectiveLocationId } : {},
        select: { id: true },
      });
      const scopedMeterIds = scopedMeters.map(meter => meter.id);

      const { meterIds: communicatingMeterIds } = await getCommunicatingMeterIdsByMeters(
        scopedMeterIds,
        date || null
      );

      if (type === 'communicating-meters') {
        targetMeterIds = communicatingMeterIds;
        message = 'Communicating meters fetched successfully';
      } else {
        const communicatingMeterSet = new Set(communicatingMeterIds);
        targetMeterIds = scopedMeterIds.filter(id => !communicatingMeterSet.has(id));
        message = 'Non-communicating meters fetched successfully';
      }
    } else {
      const messageMap = {
        'total-dtrs': 'Total DTRs fetched successfully',
        'total-lt-feeders': 'Total LT feeders fetched successfully',
        'fuse-blown': 'Fuse blown meters fetched successfully',
        'overloaded-feeders': 'Overloaded DTRs fetched successfully',
        'underloaded-feeders': 'Underloaded DTRs fetched successfully',
        'lt-fuse-blown': 'LT fuse blown data fetched successfully',
        'ht-fuse-blown': 'HT fuse blown data fetched successfully',
        'unbalanced-dtrs': 'Unbalanced DTRs fetched successfully',
        'power-failure-feeders': 'Power failure feeders fetched successfully',
      };
      message = messageMap[type] || 'Data fetched successfully';
    }

    const result = await DTRDB.getUnifiedWidgetData({
      type,
      page: pageNumber,
      pageSize: pageSizeNumber,
      search: searchTerm,
      locationId: effectiveLocationId,
      hierarchyId: hierarchyId ? parseInt(hierarchyId) : undefined,
      meterIds: targetMeterIds,
    });

    const paginationMeta = ResponseUtils.paginationMeta({
      currentPage: result.page,
      pageSize: result.pageSize,
      totalCount: result.total,
    });

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        ...paginationMeta,
        userLocation: userLocationId,
        userRole,
        filteredByLocation: !!effectiveLocationId,
        dataType: type,
      },
      message,
      traceId,
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'getUnifiedDTRData', traceId);
  }
};
