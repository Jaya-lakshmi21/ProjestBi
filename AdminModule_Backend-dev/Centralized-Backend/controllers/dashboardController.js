import DashboardDB from '../models/DashboardDB.js';
import {
  getDateTime,
  getDateInYMDFormat,
  getDateInMYFormat,
  getDateInMonthYearFormat,
  fillMissingDatesDyno,
} from '../utils/utils.js';
import { getAllConsumers } from './consumerController.js';
import { formatConsumptionGraphData } from '../utils/graphUtils.js';
import ConsumerDB from '../models/ConsumerDB.js';
import { getOrSet, generateCacheKey } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getMainWidgets = async (req, res) => {
  try {
    // Generate cache key (include appId if available for tenant isolation)
    const appId = req.user?.appId || 'default';
    const cacheKey = generateCacheKey('dashboard:widgets', { appId });

    // Use getOrSet to cache expensive dashboard aggregation (5 minutes TTL)
    const result = await getOrSet(
      cacheKey,
      async () => {
        const widgetsData = await DashboardDB.getMainWidgets();

        const now = new Date();
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        const dayBeforeYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
        const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const previousPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);

        const consumerStats = {
          totalConsumers: widgetsData.totalConsumers,
          activeConsumers: widgetsData.activeUnits,
          inactiveConsumers: widgetsData.totalUnits - widgetsData.activeUnits,
          highUsageConsumers: widgetsData.heavyUsers,
          highUsageMeterIds: widgetsData.highUsageMeterIds || [],
          averageConsumption: widgetsData.threshold?.toFixed(2),
        };

        // Get total daily electricity consumption from snapshot_data for yesterday
        const yesterdayFormatted = getDateInYMDFormat(yesterday);
        const totalDailyConsumption =
          await DashboardDB.getTotalDailyConsumption(yesterdayFormatted);

        // Get total daily electricity consumption from snapshot_data for day before yesterday
        const dayBeforeYesterdayFormatted = getDateInYMDFormat(dayBeforeYesterday);
        const dayBeforeYesterdayConsumption = await DashboardDB.getTotalDailyConsumption(
          dayBeforeYesterdayFormatted
        );

        // Calculate GMR HT Billing for yesterday using our billing calculation system
        const yesterdayBillingResult = await DashboardDB.calculateDailyBilling(yesterdayFormatted);
        const dayBeforeYesterdayBillingResult = await DashboardDB.calculateDailyBilling(
          dayBeforeYesterdayFormatted
        );

        const dailyStats = {
          yesterdayConsumption: Number(totalDailyConsumption.totalConsumption).toFixed(2),
          yesterdayMeterCount: totalDailyConsumption.meterCount || 0,
          dayBeforeYesterdayConsumption: Number(
            dayBeforeYesterdayConsumption.totalConsumption
          ).toFixed(2),
          dayBeforeYesterdayMeterCount: dayBeforeYesterdayConsumption.meterCount || 0,
          yesterdayTotalRevenue: Number(yesterdayBillingResult.summary.totalCharges).toFixed(2),
          dayBeforeYesterdayTotalRevenue: Number(
            dayBeforeYesterdayBillingResult.summary.totalCharges
          ).toFixed(2),
          yesterdayDate: getDateInYMDFormat(yesterday),
          dayBeforeYesterdayDate: getDateInYMDFormat(dayBeforeYesterday),
        };

        // Get total monthly electricity consumption from billing_data for previous month (August)
        const currentMonthConsumption = await DashboardDB.getTotalMonthlyConsumptionFromBilling(
          previousMonth.getMonth() + 1,
          previousMonth.getFullYear()
        );

        // Get total monthly electricity consumption from billing_data for previous-previous month (July)
        const previousMonthConsumption = await DashboardDB.getTotalMonthlyConsumptionFromBilling(
          previousPreviousMonth.getMonth() + 1,
          previousPreviousMonth.getFullYear()
        );

        // Calculate GMR HT Billing for monthly periods using our billing calculation system
        const currentMonthBillingResult = await DashboardDB.calculateMonthlyBilling(
          previousMonth.getMonth() + 1,
          previousMonth.getFullYear()
        );
        const previousMonthBillingResult = await DashboardDB.calculateMonthlyBilling(
          previousPreviousMonth.getMonth() + 1,
          previousPreviousMonth.getFullYear()
        );

        const monthlyStats = {
          currentMonthConsumption: Number(currentMonthConsumption.totalConsumption).toFixed(2), // Previous month (August)
          currentMonthMeterCount: currentMonthConsumption.meterCount || 0,
          previousMonthConsumption: Number(previousMonthConsumption.totalConsumption).toFixed(2), // Previous-previous month (July)
          previousMonthMeterCount: previousMonthConsumption.meterCount || 0,
          currentMonthTotalRevenue: Number(currentMonthBillingResult.summary.totalCharges).toFixed(
            2
          ), // Previous month revenue
          previousMonthTotalRevenue: Number(
            previousMonthBillingResult.summary.totalCharges
          ).toFixed(2), // Previous-previous month revenue
          currentMonth: getDateInMYFormat(previousMonth), // Previous month (August)
          previousMonth: getDateInMYFormat(previousPreviousMonth), // Previous-previous month (July)
        };

        return {
          consumerStats,
          dailyStats,
          monthlyStats,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Dashboard widgets retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching dashboard widgets:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Main Widgets');
  }
};

export const getWidgetData = async (req, res) => {
  try {
    const { data, startDate, endDate, page = 1, limit = 10 } = req.query;
    console.log(req.query);

    if (!data || !startDate || !endDate) {
      console.log(`❌ [ERROR] Missing required parameters`);
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Missing required parameters: data, startDate, endDate',
        hint: 'Please provide all required query parameters: data, startDate, and endDate',
      });
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Convert DD-MM-YYYY format to YYYY-MM-DD for database queries
    const convertDateFormat = dateStr => {
      if (dateStr && dateStr.includes('-') && dateStr.length === 10) {
        const parts = dateStr.split('-');
        if (parts[0].length === 2 && parts[2].length === 4) {
          // DD-MM-YYYY format - convert to YYYY-MM-DD
          return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }
      return dateStr; // Return as-is if not DD-MM-YYYY format
    };

    const convertedStartDate = convertDateFormat(startDate);
    const convertedEndDate = convertDateFormat(endDate);

    let result = { data: [], pagination: {} };
    const requestQuery = {
      query: {
        page,
        limit,
        // Don't pass startDate/endDate for all-consumers to avoid filtering out consumers without readings
      },
    };

    // For cases that need date filtering
    const requestQueryWithDates = {
      query: {
        page,
        limit,
        startDate,
        endDate,
      },
    };

    const response = {
      json: data => {
        console.log(data);
      },
      status: 'return',
    };

    switch (data) {
      case 'all-consumers':
        const consumersData = await getAllConsumers(requestQuery, response);
        result = {
          data: consumersData.data,
          pagination: consumersData.pagination,
        };
        break;
      case 'high-usage':
        // Get high usage meter IDs from existing database logic
        let { highUsageMeterIds } = await DashboardDB.computeHighUsageConsumersNew();
        const highUsageFilters = { meterIds: highUsageMeterIds };
        const highUsageConsumersData = await ConsumerDB.getAllConsumers(
          pageNum,
          limitNum,
          highUsageFilters
        );

        // Import mapConsumersToRows function for high usage formatting
        const { mapConsumersToRows } = await import('./consumerController.js');

        // Fetch RMD data from billing_data for all high usage meter IDs
        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        try {
          // Get billing data for all high usage meter IDs
          const billingData = await prisma.billing_data.findMany({
            where: {
              meter_id: { in: highUsageMeterIds.map(id => id.toString()) },
            },
            orderBy: { bill_date: 'desc' },
            select: {
              meter_id: true,
              recorded_md_kva_import: true,
              recorded_md_kva_export: true,
              recorded_md_kva_import_time: true,
              recorded_md_kva_export_time: true,
            },
          });

          // Create a map of meter_id -> latest RMD data
          const billingDataMap = new Map();
          billingData.forEach(bill => {
            if (!billingDataMap.has(bill.meter_id)) {
              billingDataMap.set(bill.meter_id, bill);
            }
          });

          // Format the data with high usage fields (cmd and rmd columns)
          const formattedHighUsageRows = mapConsumersToRows(
            highUsageConsumersData.data,
            'occupied',
            true,
            billingDataMap
          );

          result = {
            data: formattedHighUsageRows,
            pagination: highUsageConsumersData.pagination,
          };
        } finally {
          await prisma.$disconnect();
        }
        break;

      case 'electricity-usage':
        // Handle legacy electricity-usage calls - default to daily
        console.log(
          '🔌 [DEBUG] electricity-usage case - convertedStartDate:',
          convertedStartDate,
          'convertedEndDate:',
          convertedEndDate
        );
        let electricityUsageMeterIds = await DashboardDB.getDailyConsumptionConsumers(
          convertedStartDate,
          convertedEndDate,
          skip,
          limitNum
        );
        console.log('🔌 [DEBUG] electricity-usage - meterIds:', electricityUsageMeterIds);
        requestQueryWithDates.query.meterIds = electricityUsageMeterIds.join(',');
        let electricityUsageConsumers = await getAllConsumers(requestQueryWithDates, response);
        console.log('🔌 [DEBUG] electricity-usage - consumers result:', electricityUsageConsumers);
        result = {
          data: electricityUsageConsumers.data,
          pagination: electricityUsageConsumers.pagination,
        };
        break;

      case 'electricity-usage-daily':
        // Get meter IDs for consumers who contributed to daily electricity usage
        let dailyElectricityUsageMeterIds = await DashboardDB.getDailyConsumptionConsumers(
          convertedStartDate,
          convertedEndDate,
          skip,
          limitNum
        );
        requestQueryWithDates.query.meterIds = dailyElectricityUsageMeterIds.join(',');
        let dailyElectricityUsageConsumers = await getAllConsumers(requestQueryWithDates, response);
        result = {
          data: dailyElectricityUsageConsumers.data,
          pagination: dailyElectricityUsageConsumers.pagination,
        };
        break;

      case 'electricity-usage-monthly':
        // Get meter IDs for consumers who contributed to monthly electricity usage
        let monthlyElectricityUsageMeterIds = await DashboardDB.getMonthlyConsumptionConsumers(
          convertedStartDate,
          convertedEndDate,
          skip,
          limitNum
        );
        requestQueryWithDates.query.meterIds = monthlyElectricityUsageMeterIds.join(',');
        let monthlyElectricityUsageConsumers = await getAllConsumers(
          requestQueryWithDates,
          response
        );
        result = {
          data: monthlyElectricityUsageConsumers.data,
          pagination: monthlyElectricityUsageConsumers.pagination,
        };
        break;

      case 'chart-daily-consumption':
        // Get meter IDs for consumers who contributed to daily consumption for the date range
        let chartDailyConsumptionMeterIds = await DashboardDB.getChartDailyConsumptionConsumers(
          convertedStartDate,
          convertedEndDate,
          null, // targetConsumption not used in current implementation
          skip,
          limitNum
        );
        requestQueryWithDates.query.meterIds = chartDailyConsumptionMeterIds.join(',');
        let chartDailyConsumptionConsumers = await getAllConsumers(requestQueryWithDates, response);
        // console.log(chartDailyConsumptionConsumers);
        result = {
          data: chartDailyConsumptionConsumers.data,
          pagination: chartDailyConsumptionConsumers.pagination,
        };
        break;

      case 'chart-monthly-consumption':
        // Get meter IDs for consumers who contributed to monthly consumption for the date range
        let chartMonthlyConsumptionMeterIds = await DashboardDB.getChartMonthlyConsumptionConsumers(
          convertedStartDate,
          convertedEndDate,
          null, // targetConsumption not used in current implementation
          skip,
          limitNum
        );
        requestQueryWithDates.query.meterIds = chartMonthlyConsumptionMeterIds.join(',');
        let chartMonthlyConsumptionConsumers = await getAllConsumers(
          requestQueryWithDates,
          response
        );
        result = {
          data: chartMonthlyConsumptionConsumers.data,
          pagination: chartMonthlyConsumptionConsumers.pagination,
        };
        break;

      case 'communicating':
        // Get consumers whose meters are communicating (have readings today)
        let { communicatingMeterIds } = await ConsumerDB.getMeterCommunicationStatus();
        requestQuery.query.meterIds = communicatingMeterIds;
        let communicatingData = await getAllConsumers(requestQuery, response);
        result = {
          data: communicatingData.data,
          pagination: communicatingData.pagination,
        };
        break;

      case 'non-communicating':
        // Get consumers whose meters are non-communicating (no readings today)
        let { nonCommunicatingMeterIds } = await ConsumerDB.getMeterCommunicationStatus();
        requestQuery.query.meterIds = nonCommunicatingMeterIds;
        let nonCommunicatingData = await getAllConsumers(requestQuery, response);
        result = {
          data: nonCommunicatingData.data,
          pagination: nonCommunicatingData.pagination,
        };
        break;

      default:
        return ResponseUtils.sendError(res, {
          statusCode: 400,
          code: 'BAD_REQUEST',
          message: `Invalid data type: ${data}`,
          details: 'Supported types: all-consumers, high-usage, electricity-usage, electricity-usage-daily, electricity-usage-monthly, chart-daily-consumption, chart-monthly-consumption, communicating, non-communicating',
          hint: 'Please provide a valid data type from the supported list',
        });
    }

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        pagination: result.pagination,
      },
      message: `${data} data retrieved successfully`,
    });
  } catch (error) {
    console.error('Error fetching widget data:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Widget Data');
  }
};

export const getMainGraphAnalytics = async (req, res) => {
  try {
    const { startMonth, endMonth, year } = req.query;

    // Cache graph analytics (5 minutes TTL)
    const cacheKey = generateCacheKey('dashboard:graph-analytics', { startMonth, endMonth, year });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const dailyRaw = await DashboardDB.graphDashboardAnalytics('daily');
        const monthlyRaw = await DashboardDB.graphDashboardAnalytics('monthly', {
          startMonth: startMonth ? parseInt(startMonth) : null,
          endMonth: endMonth ? parseInt(endMonth) : null,
          year: year ? parseInt(year) : null,
        });

        const daily = formatConsumptionGraphData(dailyRaw, 'daily');
        const monthly = formatConsumptionGraphData(monthlyRaw, 'monthly');

        // Fill missing dates if needed
        const dailyFilled = fillMissingDatesDyno(daily.xAxisData, daily.sums, 'MMM DD', 'day');
        const monthlyFilled = fillMissingDatesDyno(
          monthly.xAxisData,
          monthly.sums,
          'MMM YYYY',
          'month'
        );

        return {
          daily: {
            xAxisData: dailyFilled.dates,
            seriesData: [
              {
                name: 'Daily kVAh',
                data: dailyFilled.values,
              },
            ],
          },
          monthly: {
            xAxisData: monthlyFilled.dates,
            seriesData: [
              {
                name: 'Monthly kVAh',
                data: monthlyFilled.values,
              },
            ],
          },
          seriesColors: ['#3B82F6', '#10B981'],
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Graph analytics retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching graph analytics:', {
      error: error.message,
      stack: error.stack,
      timestamp: getDateTime(),
    });

    return ResponseUtils.handleControllerError(error, res, 'Get Main Graph Analytics');
  }
};
export const getLatestTamperEvents = async (req, res) => {
  try {
    const { limit, meterId, from, to, tamperType, tamperStatus } = req.query;
    const parsedLimit = limit ? Math.max(1, Math.min(100, parseInt(String(limit), 10) || 20)) : 20;
    const options = {
      limit: parsedLimit,
      meterId: meterId ? Number(meterId) : undefined,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      tamperType: tamperType || undefined,
      tamperStatus: tamperStatus || undefined,
    };

    // Cache key with all filter parameters (2 minutes TTL for alerts)
    const cacheKey = generateCacheKey('dashboard:tamper-events', options);
    const events = await getOrSet(
      cacheKey,
      async () => {
        return await DashboardDB.getLatestTamperEvents(options);
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: events,
      message: 'Latest tamper events retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching latest tamper events:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Latest Tamper Events');
  }
};

export const getMonthlyConsumption = async (req, res) => {
  try {
    // Extract month parameters from query
    const { startMonth, endMonth, year } = req.query;

    // Validate required parameters
    if (!startMonth || !year) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'startMonth and year are required parameters',
        hint: 'Please provide both startMonth (1-12) and year query parameters',
      });
    }

    const monthParams = {
      startMonth: parseInt(startMonth),
      endMonth: endMonth ? parseInt(endMonth) : null,
      year: parseInt(year),
    };

    // Validate month range
    if (monthParams.startMonth < 1 || monthParams.startMonth > 12) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'startMonth must be between 1 and 12',
        hint: 'Please provide a valid month number between 1 and 12',
      });
    }

    if (monthParams.endMonth && (monthParams.endMonth < 1 || monthParams.endMonth > 12)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'endMonth must be between 1 and 12',
        hint: 'Please provide a valid month number between 1 and 12',
      });
    }

    if (monthParams.endMonth && monthParams.endMonth < monthParams.startMonth) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'endMonth must be greater than or equal to startMonth',
        hint: 'Please ensure endMonth is not less than startMonth',
      });
    }

    // Cache monthly consumption (5 minutes TTL)
    const cacheKey = generateCacheKey('dashboard:monthly-consumption', monthParams);
    const result = await getOrSet(
      cacheKey,
      async () => {
        const consumptionData = await DashboardDB.graphDashboardAnalytics('monthly', monthParams);

        // Transform data to match frontend expectations
        const { monthlyxAxisData, monthlysums } = consumptionData.reduce(
          (acc, item) => {
            acc.monthlyxAxisData.push(getDateInMYFormat(new Date(item.consumption_date + '-01')));
            acc.monthlysums.push((item.total_consumption || 0).toFixed(2));
            return acc;
          },
          { monthlyxAxisData: [], monthlysums: [] }
        );

        const monthly = fillMissingDatesDyno(
          monthlyxAxisData,
          monthlysums,
          'DD MMM, YYYY',
          'month'
        );

        const monthlyData = {
          xAxisData: monthly.dates,
          sums: monthly.values,
        };

        return {
          monthly: monthlyData,
          parameters: {
            startMonth: monthParams.startMonth,
            endMonth: monthParams.endMonth,
            year: monthParams.year,
          },
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Monthly consumption data retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getMonthlyConsumption: Error fetching monthly consumption:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Monthly Consumption');
  }
};

// Tariff-related methods
export const getTariffStructure = async (req, res) => {
  try {
    const { type, category } = req.query;

    // Convert category to null if not provided (to get all categories)
    const categoryParam = category !== undefined ? category : null;

    // Cache tariff structure (30 minutes TTL - very static data)
    const cacheKey = generateCacheKey('dashboard:tariff-structure', {
      type,
      category: categoryParam,
    });
    const tariffData = await getOrSet(
      cacheKey,
      async () => {
        return await DashboardDB.getTariffStructure(type, categoryParam);
      },
      1800
    ); // Cache for 30 minutes

    // Return data in the required format as an array
    let tariffArray = [];
    if (tariffData && Array.isArray(tariffData)) {
      tariffArray = tariffData;
    } else if (tariffData) {
      // Handle case where single tariff is returned (backward compatibility)
      tariffArray = [tariffData];
    }

    return ResponseUtils.sendSuccess(res, {
      data: tariffArray,
      message: 'Tariff structure retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getTariffStructure: Error fetching tariff structure:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Tariff Structure');
  }
};

export const getTariffSlabRate = async (req, res) => {
  try {
    const { slabId, consumption } = req.query;

    if (!slabId) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'slabId is required',
        hint: 'Please provide the slabId query parameter',
      });
    }

    // Cache tariff slab rate (30 minutes TTL - static data)
    const cacheKey = generateCacheKey('dashboard:tariff-slab-rate', { slabId, consumption });
    const slabRate = await getOrSet(
      cacheKey,
      async () => {
        return await DashboardDB.getTariffSlabRate(
          parseInt(slabId),
          consumption ? parseFloat(consumption) : null
        );
      },
      1800
    ); // Cache for 30 minutes

    return ResponseUtils.sendSuccess(res, {
      data: slabRate,
      message: 'Tariff slab rate retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getTariffSlabRate: Error fetching tariff slab rate:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Tariff Slab Rate');
  }
};
export const getGraphAnalyticskVAh = async (req, res) => {
  console.log('✅ Controller hit: getGraphAnalyticskVAh');
  try {
    const { startMonth, endMonth, year, consumerId } = req.query;
    const routeConsumerId = req.params.consumerId; // From route parameter
    const finalConsumerId = consumerId || routeConsumerId; // Prefer query param, fallback to route param
    console.log('Query params:', {
      startMonth,
      endMonth,
      year,
      consumerId,
      routeConsumerId,
      finalConsumerId,
    });

    // Cache kVAh analytics (5 minutes TTL)
    const cacheKey = generateCacheKey('dashboard:graph-analytics-kvah', {
      startMonth,
      endMonth,
      year,
      consumerId: finalConsumerId,
    });
    const result = await getOrSet(
      cacheKey,
      async () => {
        // Fetch from DB (pass consumerId if provided)
        const dailyRaw = await DashboardDB.graphDashboardAnalyticskVAh(
          'daily',
          {},
          finalConsumerId ? parseInt(finalConsumerId) : null
        );
        const monthlyRaw = await DashboardDB.graphDashboardAnalyticskVAh(
          'monthly',
          {
            startMonth: startMonth ? parseInt(startMonth) : null,
            endMonth: endMonth ? parseInt(endMonth) : null,
            year: year ? parseInt(year) : null,
          },
          finalConsumerId ? parseInt(finalConsumerId) : null
        );

        // Map DB results to graph format
        const daily = {
          xAxisData: dailyRaw.map(r => r.consumption_date),
          sums: dailyRaw.map(r => r.totalConsumption),
        };

        const monthly = {
          xAxisData: monthlyRaw.map(r => r.consumption_month),
          sums: monthlyRaw.map(r => r.totalConsumption),
        };

        // Fill missing values
        const dailyFilled = fillMissingDatesDyno(daily.xAxisData, daily.sums, 'MMM DD', 'day');
        const monthlyFilled = fillMissingDatesDyno(
          monthly.xAxisData,
          monthly.sums,
          'MMM YYYY',
          'month'
        );

        return {
          daily: {
            xAxisData: dailyFilled.dates,
            seriesData: [
              {
                name: finalConsumerId
                  ? 'Consumer Daily kVAh Consumption'
                  : 'Daily kVAh_I Consumption',
                data: dailyFilled.values,
              },
            ],
          },
          monthly: {
            xAxisData: monthlyFilled.dates,
            seriesData: [
              {
                name: finalConsumerId
                  ? 'Consumer Monthly kVAh Consumption'
                  : 'Monthly kVAh_I Consumption',
                data: monthlyFilled.values,
              },
            ],
          },
          seriesColors: ['#3B82F6', '#10B981'],
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'kVAh graph analytics retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching kVAh_I analytics:', {
      error: error.message,
      stack: error.stack,
      timestamp: getDateTime(),
    });

    return ResponseUtils.handleControllerError(error, res, 'Get Graph Analytics kVAh');
  }
};

/**
 * GET /api/dashboard/high-usage-consumers
 * Query params: page (default 1), limit (default 20), startDate, endDate (all optional)
 * Returns high usage consumers (consumers with consumption above average) with pagination
 */
export const getHighUsageConsumers = async (req, res) => {
  try {
    const { page, limit, startDate, endDate, search } = req.query;

    // Parse and validate pagination params
    const parsedPage = page ? Math.max(1, parseInt(String(page), 10) || 1) : 1;
    const parsedLimit = limit
      ? Math.max(1, Math.min(100, parseInt(String(limit), 10) || 20))
      : 20;

    // Build options object
    const options = {
      page: parsedPage,
      limit: parsedLimit,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      search: search ? String(search).trim() : undefined,
    };

    // Call data access layer
    const result = await DashboardDB.getHighUsageConsumers(options);

    // Format and send response using ResponseUtils
    return ResponseUtils.sendSuccess(res, {
      data: result.consumers,
      meta: {
        pagination: result.pagination,
        date: result.date,
      },
      message: 'High usage consumers retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching high usage consumers:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get High Usage Consumers');
  }
};
