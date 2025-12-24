import { getDayRange } from '../utils/utils.js';
import { generateCacheKey, getCache, setCache, invalidatePattern } from '../utils/redisCache.js';

/**
 * ConsumptionService - Calculates energy consumption
 *
 * Single flexible method: You pass dates and meters, it calculates consumption.
 */

class ConsumptionService {
  // Map snapshot_data fields to billing_data fields
  static FIELD_MAPPING = {
    kVAh_I: 'import_kvah_total',
    kVAh_E: 'export_kvah_total',
    kWh_I: 'import_kwh_total',
    kWh_E: 'export_kwh_total',
  };

  constructor(prisma, meterConfigService) {
    this.prisma = prisma;
    this.meterConfig = meterConfigService;
  }

  /**
   * Calculate consumption for any period and meter(s)
   *
   * @param {string} startDate - Start date (YYYY-MM-DD)
   * @param {string} endDate - End date (YYYY-MM-DD)
   * @param {number|number[]|null} meterIds - Meter ID, array of IDs, or null for all
   * @returns {Promise<object>} Consumption data
   *
   * @example
   * // Single day, single meter
   * await calculate('2024-01-15', '2024-01-15', 14);
   *
   * // Week, multiple meters
   * await calculate('2024-01-15', '2024-01-21', [14, 15, 16]);
   *
   * // Month, all meters
   * await calculate('2024-01-01', '2024-01-31');
   *
   * // Year, all meters
   * await calculate('2024-01-01', '2024-12-31');
   */
  async calculate(startDate, endDate, meterIds = null) {
    const cacheKey = generateCacheKey('consumption', {
      startDate,
      endDate,
      meterIds: Array.isArray(meterIds) ? meterIds.join(',') : meterIds,
    });

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      // Parse dates
      const { dayStart: start } = getDayRange(startDate);
      const { nextDayEnd: end } = getDayRange(endDate);

      // Get consumption sources from database
      const sourceMap = await this.meterConfig.getConsumptionSourceMap();
      const uniqueSources = await this.meterConfig.getUniqueConsumptionSources();

      // Build dynamic SELECT
      const selectFields = { meterId: true, snapshot_Time: true };
      uniqueSources.forEach(source => {
        selectFields[source] = true;
      });

      // Build dynamic WHERE
      const whereClause = { snapshot_Time: { gte: start, lt: end } };

      if (meterIds !== null) {
        whereClause.meterId = Array.isArray(meterIds) ? { in: meterIds } : meterIds;
      }

      // Query snapshot data
      const snapshots = await this.prisma.snapshot_data.findMany({
        where: whereClause,
        select: selectFields,
        orderBy: [{ meterId: 'asc' }, { snapshot_Time: 'asc' }],
      });

      // Process snapshots
      const meterData = new Map();

      for (const snapshot of snapshots) {
        const field = sourceMap.get(snapshot.meterId);
        if (!field) continue;

        if (!meterData.has(snapshot.meterId)) {
          meterData.set(snapshot.meterId, { first: null, last: null, field });
        }

        const data = meterData.get(snapshot.meterId);
        const reading = Number(snapshot[field] || 0);

        if (data.first === null) data.first = reading;
        data.last = reading;
      }

      // Calculate consumption
      const results = [];
      let totalConsumption = 0;

      for (const [meterId, data] of meterData) {
        if (data.first !== null && data.last !== null) {
          const consumption = data.last - data.first;

          if (consumption >= 0 && consumption < 1000000) {
            results.push({
              meterId,
              consumptionField: data.field,
              consumption: Number(consumption.toFixed(3)),
              firstReading: data.first,
              lastReading: data.last,
            });

            totalConsumption += consumption;
          }
        }
      }

      const response = {
        startDate,
        endDate,
        totalConsumption: Number(totalConsumption.toFixed(3)),
        meterCount: results.length,
        meters: results,
      };

      // Smart caching
      const ttl = this._isHistoricalPeriod(endDate) ? 86400 : 300;
      await setCache(cacheKey, response, ttl);

      return response;
    } catch (error) {
      throw new Error(`Failed to calculate consumption: ${error.message}`);
    }
  }

  /**
   * Check if period is historical (for cache TTL)
   * @private
   */
  _isHistoricalPeriod(endDate) {
    const date = new Date(endDate);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    return date < yesterday;
  }

  /**
   * Invalidate cache
   */
  async invalidateCache(pattern = null) {
    if (pattern) {
      await invalidatePattern(`*consumption*${pattern}*`);
    } else {
      await invalidatePattern('*consumption*');
    }
  }
}

export default ConsumptionService;
