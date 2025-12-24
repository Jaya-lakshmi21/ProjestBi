import { PrismaClient } from '@prisma/client';
import { getCache, setCache, invalidatePattern } from '../utils/redisCache.js';

/**
 * WidgetService - Aggregates data for dashboard widgets
 *
 * Responsible for:
 * - Dashboard widget data aggregation
 * - Consumer statistics
 * - Daily and monthly stats
 * - High usage consumer detection
 * - Parallel data fetching for performance
 */

class WidgetService {
  constructor(prisma, consumptionService, billingService, meterConfigService) {
    this.prisma = prisma;
    this.consumption = consumptionService;
    this.billing = billingService;
    this.meterConfig = meterConfigService;
  }

  /**
   * Get all main widget data (optimized with parallel queries)
   * @returns {Promise<object>}
   */
  async getMainWidgets() {
    const cacheKey = 'widgets:main';

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      const now = new Date();
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const dayBeforeYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
      const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const previousPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);

      // Format dates for queries
      const yesterdayStr = yesterday.toISOString().split('T')[0];
      const dayBeforeYesterdayStr = dayBeforeYesterday.toISOString().split('T')[0];
      const prevMonth = previousMonth.getMonth() + 1;
      const prevYear = previousMonth.getFullYear();
      const prevPrevMonth = previousPreviousMonth.getMonth() + 1;
      const prevPrevYear = previousPreviousMonth.getFullYear();

      // **OPTIMIZATION: Parallel queries instead of sequential**
      const [
        consumerStats,
        activeMetersToday,
        yesterdayConsumption,
        dayBeforeConsumption,
        prevMonthConsumption,
        prevPrevMonthConsumption,
        highUsageData,
      ] = await Promise.all([
        this._getConsumerStats(),
        this._getActiveMetersToday(),
        this.consumption.getDailyConsumption(yesterdayStr),
        this.consumption.getDailyConsumption(dayBeforeYesterdayStr),
        this.consumption.getMonthlyConsumption(prevMonth, prevYear),
        this.consumption.getMonthlyConsumption(prevPrevMonth, prevPrevYear),
        this._getHighUsageConsumers(),
      ]);

      // Build response
      const response = {
        consumerStats: {
          totalConsumers: consumerStats.totalConsumers,
          activeConsumers: activeMetersToday,
          inactiveConsumers: consumerStats.totalMeters - activeMetersToday,
          highUsageConsumers: highUsageData.count,
          highUsageMeterIds: highUsageData.meterIds,
          averageConsumption: '0.00', // Can be calculated if needed
        },
        dailyStats: {
          yesterdayConsumption: Number(yesterdayConsumption.totalConsumption).toFixed(2),
          yesterdayMeterCount: yesterdayConsumption.meterCount,
          dayBeforeYesterdayConsumption: Number(dayBeforeConsumption.totalConsumption).toFixed(2),
          dayBeforeYesterdayMeterCount: dayBeforeConsumption.meterCount,
          yesterdayTotalRevenue: '0.00', // Can be calculated from billing service
          dayBeforeYesterdayTotalRevenue: '0.00',
          yesterdayDate: yesterdayStr,
          dayBeforeYesterdayDate: dayBeforeYesterdayStr,
        },
        monthlyStats: {
          currentMonthConsumption: Number(prevMonthConsumption.totalConsumption).toFixed(2),
          currentMonthMeterCount: prevMonthConsumption.meterCount,
          previousMonthConsumption: Number(prevPrevMonthConsumption.totalConsumption).toFixed(2),
          previousMonthMeterCount: prevPrevMonthConsumption.meterCount,
          currentMonthTotalRevenue: '0.00',
          previousMonthTotalRevenue: '0.00',
          currentMonth: this._formatMonth(previousMonth),
          previousMonth: this._formatMonth(previousPreviousMonth),
        },
      };

      // Cache for 5 minutes
      await setCache(cacheKey, response, 300);

      return response;
    } catch (error) {
      console.error('[WidgetService] Error getting main widgets:', error);
      throw error;
    }
  }

  /**
   * Get consumer statistics
   * @private
   */
  async _getConsumerStats() {
    const [totalConsumers, totalMeters] = await Promise.all([
      this.prisma.consumers.count(),
      this.prisma.meters.count(),
    ]);

    return { totalConsumers, totalMeters };
  }

  /**
   * Get active meters today
   * @private
   */
  async _getActiveMetersToday() {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      23,
      59,
      59,
      999
    );

    const activeMeterIds = await this.prisma.meter_readings.findMany({
      where: {
        readingDate: {
          gte: startOfToday,
          lte: endOfToday,
        },
      },
      select: {
        meterId: true,
      },
      distinct: ['meterId'],
    });

    return activeMeterIds.length;
  }

  /**
   * Get high usage consumers (RMD > Sanctioned Load)
   * @private
   */
  async _getHighUsageConsumers() {
    try {
      const currentMonth = new Date();
      const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      const endOfMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + 1,
        0,
        23,
        59,
        59,
        999
      );

      // Get consumption source map from database
      const sourceMap = await this.meterConfig.getConsumptionSourceMap();

      // Get all consumers with meters
      const consumers = await this.prisma.consumers.findMany({
        select: {
          id: true,
          consumerNumber: true,
          name: true,
          sanctionedLoad: true,
          locations: {
            select: {
              meters: {
                select: {
                  id: true,
                  serialNumber: true,
                },
              },
            },
          },
        },
      });

      const highUsageMeterIds = [];
      let highUsageCount = 0;

      for (const consumer of consumers) {
        if (!consumer.locations?.meters?.[0]) continue;

        const meter = consumer.locations.meters[0];
        const meterId = meter.id;
        const sanctionedLoad = parseFloat(consumer.sanctionedLoad || 0);

        // Get consumption source field for this meter from database
        const consumptionSource = sourceMap.get(meterId);

        if (!consumptionSource) {
          continue; // Skip meters without consumption source configured
        }

        // Map consumption source to billing_data fields
        const billingFieldMapping = {
          kVAh_I: { field: 'recorded_md_kva_import', time: 'recorded_md_kva_import_time' },
          kVAh_E: { field: 'recorded_md_kva_export', time: 'recorded_md_kva_export_time' },
          kWh_I: { field: 'recorded_md_kva_import', time: 'recorded_md_kva_import_time' },
          kWh_E: { field: 'recorded_md_kva_export', time: 'recorded_md_kva_export_time' },
        };

        const billingFields = billingFieldMapping[consumptionSource];
        if (!billingFields) {
          continue;
        }

        const kVAhField = billingFields.field;
        const timeField = billingFields.time;

        // Get latest billing record for current month
        const latestRecord = await this.prisma.billing_data.findFirst({
          where: {
            meter_id: meterId.toString(),
            [timeField]: {
              not: null,
              gte: startOfMonth,
              lte: endOfMonth,
            },
          },
          orderBy: {
            [timeField]: 'desc',
          },
          select: {
            [kVAhField]: true,
          },
        });

        if (latestRecord && latestRecord[kVAhField]) {
          const recordedDemand = parseFloat(latestRecord[kVAhField]);
          if (recordedDemand > sanctionedLoad) {
            highUsageCount++;
            highUsageMeterIds.push(meterId);
          }
        }
      }

      return {
        count: highUsageCount,
        meterIds: highUsageMeterIds,
      };
    } catch (error) {
      console.error('[WidgetService] Error getting high usage consumers:', error);
      return { count: 0, meterIds: [] };
    }
  }

  /**
   * Format month for display
   * @private
   */
  _formatMonth(date) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  /**
   * Invalidate widget cache
   */
  async invalidateCache() {
    await invalidatePattern('widgets:*');
  }
}

export default WidgetService;
