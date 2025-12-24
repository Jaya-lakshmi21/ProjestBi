/**
 * MeterConfigService - Manages meter consumption source configuration
 *
 * 100% Database-driven - No hardcoded values
 * Reads consumption_source column from meters table to determine which field
 * from snapshot_data to use for consumption calculations.
 */

import {
  generateCacheKey,
  getCache,
  setCache,
  deleteCache,
  invalidatePattern,
} from '../utils/redisCache.js';

class MeterConfigService {
  // Supported consumption source fields from snapshot_data table
  static VALID_SOURCES = ['kVAh_I', 'kVAh_E', 'kWh_I', 'kWh_E'];

  // Cache TTL (1 hour)
  static CACHE_TTL = 3600;

  constructor(prisma) {
    this.prisma = prisma;
  }

  /**
   * Get consumption source field for a specific meter (from database)
   *
   * @param {number} meterId - Meter ID
   * @param {number|null} locationId - Optional location ID for filtering
   * @returns {Promise<string|null>} Field name ('kVAh_I' | 'kVAh_E' | 'kWh_I' | 'kWh_E' | null)
   */
  async getConsumptionSourceField(meterId, locationId = null) {
    if (!meterId || typeof meterId !== 'number') {
      return null;
    }

    const cacheKey = generateCacheKey('consumption_source', { meterId, locationId });
    const cached = await this._getCached(cacheKey);
    if (cached !== undefined && cached !== null) return cached;

    try {
      const where = this._addLocationFilter({ id: meterId }, locationId);

      const meter = await this.prisma.meters.findUnique({
        where,
        select: { consumption_source: true },
      });

      const field = meter?.consumption_source || null;
      await this._setCache(cacheKey, field, MeterConfigService.CACHE_TTL);

      return field;
    } catch (error) {
      throw new Error(`Failed to get consumption source for meter ${meterId}: ${error.message}`);
    }
  }

  /**
   * Get consumption source map for all active meters
   * Returns Map<meterId, consumptionSource> for O(1) lookups
   *
   * @param {number|null} locationId - Optional location ID for filtering
   * @returns {Promise<Map<number, string>>} Map of meter ID to consumption source
   */
  async getConsumptionSourceMap(locationId = null) {
    const cacheKey = this._getCacheKey('consumption_source:map', locationId);
    const cached = await this._getCached(cacheKey);
    if (cached !== undefined && cached !== null) {
      // Convert array back to Map for cached data
      return new Map(cached);
    }

    try {
      const meters = await this._getActiveMetersWithSource(
        {
          id: true,
          consumption_source: true,
        },
        locationId
      );

      const map = new Map();
      meters.forEach(meter => map.set(meter.id, meter.consumption_source));

      // Convert Map to array for Redis serialization
      const mapArray = Array.from(map.entries());
      await this._setCache(cacheKey, mapArray, MeterConfigService.CACHE_TTL);
      return map;
    } catch (error) {
      throw new Error(`Failed to get consumption source map: ${error.message}`);
    }
  }

  /**
   * Get unique consumption sources being used in the system
   * Returns Set of all unique consumption source values
   *
   * @param {number|null} locationId - Optional location ID for filtering
   * @returns {Promise<Set<string>>} Set of unique consumption sources
   */
  async getUniqueConsumptionSources(locationId = null) {
    const cacheKey = this._getCacheKey('consumption_source:unique', locationId);
    const cached = await this._getCached(cacheKey);
    if (cached !== undefined && cached !== null) {
      // Convert array back to Set for cached data
      return new Set(cached);
    }

    try {
      const meters = await this.prisma.meters.findMany({
        where: this._getActiveMeterWhere(locationId),
        select: { consumption_source: true },
        distinct: ['consumption_source'],
      });

      const sources = new Set();
      meters.forEach(meter => {
        if (meter.consumption_source) sources.add(meter.consumption_source);
      });

      // Convert Set to array for Redis serialization
      const sourcesArray = Array.from(sources);
      await this._setCache(cacheKey, sourcesArray, MeterConfigService.CACHE_TTL);
      return sources;
    } catch (error) {
      throw new Error(`Failed to get unique consumption sources: ${error.message}`);
    }
  }

  /**
   * Get all meter IDs by consumption source type
   *
   * @param {string} sourceType - Source type ('kVAh_I' | 'kVAh_E' | 'kWh_I' | 'kWh_E')
   * @param {number|null} locationId - Optional location ID for filtering
   * @returns {Promise<number[]>} Array of meter IDs
   */
  async getMeterIdsBySource(sourceType, locationId = null) {
    this._validateSource(sourceType);

    const cacheKey = this._getCacheKey(
      `consumption_source:${sourceType.toLowerCase()}_ids`,
      locationId
    );
    const cached = await this._getCached(cacheKey);
    if (cached !== undefined && cached !== null) return cached;

    try {
      const meters = await this.prisma.meters.findMany({
        where: {
          consumption_source: sourceType,
          ...this._getActiveMeterWhere(locationId),
        },
        select: { id: true },
      });

      const ids = meters.map(m => m.id);
      await this._setCache(cacheKey, ids, MeterConfigService.CACHE_TTL);
      return ids;
    } catch (error) {
      throw new Error(`Failed to get meters by source ${sourceType}: ${error.message}`);
    }
  }

  /**
   * Update consumption source for a meter
   *
   * @param {number} meterId - Meter ID
   * @param {string} sourceField - Consumption source ('kVAh_I' | 'kVAh_E' | 'kWh_I' | 'kWh_E')
   * @returns {Promise<boolean>} Success status
   */
  async updateConsumptionSource(meterId, sourceField) {
    this._validateSource(sourceField);

    try {
      await this.prisma.meters.update({
        where: { id: meterId },
        data: {
          consumption_source: sourceField,
          updatedAt: new Date(),
        },
      });

      await this.invalidateCache(meterId);
      return true;
    } catch (error) {
      throw new Error(`Failed to update consumption source for meter ${meterId}: ${error.message}`);
    }
  }

  /**
   * Get consumption source statistics
   *
   * @param {number|null} locationId - Optional location ID for filtering
   * @returns {Promise<object>} Statistics about consumption source distribution
   */
  async getConsumptionSourceStats(locationId = null) {
    const cacheKey = this._getCacheKey('consumption_source:stats', locationId);
    const cached = await this._getCached(cacheKey);
    if (cached !== undefined && cached !== null) return cached;

    try {
      const stats = await this.prisma.meters.groupBy({
        by: ['consumption_source'],
        where: this._getActiveMeterWhere(locationId),
        _count: { consumption_source: true },
      });

      const formattedStats = { total: 0, bySource: {}, unmapped: 0 };

      stats.forEach(stat => {
        const source = stat.consumption_source || 'unmapped';
        const count = stat._count.consumption_source;

        if (source === 'unmapped' || !stat.consumption_source) {
          formattedStats.unmapped = count;
        } else {
          formattedStats.bySource[source] = count;
        }

        formattedStats.total += count;
      });

      await this._setCache(cacheKey, formattedStats, 300);
      return formattedStats;
    } catch (error) {
      throw new Error(`Failed to get consumption source stats: ${error.message}`);
    }
  }

  /**
   * Invalidate cache
   *
   * @param {number|null} meterId - Specific meter ID or null to clear all
   */
  async invalidateCache(meterId = null) {
    if (meterId) {
      const cacheKey = generateCacheKey('consumption_source', { meterId });
      await deleteCache(cacheKey);
    } else {
      await invalidatePattern('consumption_source:*');
    }
  }

  /**
   * Validate if a consumption source is valid
   *
   * @param {string} source - Source field to validate
   * @returns {boolean} True if valid
   */
  static isValidSource(source) {
    return MeterConfigService.VALID_SOURCES.includes(source);
  }

  /**
   * Get all valid consumption sources
   *
   * @returns {string[]} Array of valid source field names
   */
  static getValidSources() {
    return [...MeterConfigService.VALID_SOURCES];
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Private Helper Methods (DRY)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  /**
   * Get cached value
   * @private
   */
  async _getCached(cacheKey) {
    if (!cacheKey) return undefined;
    const cached = await getCache(cacheKey);
    return cached !== null && cached !== undefined ? cached : undefined;
  }

  /**
   * Set cache value
   * @private
   */
  async _setCache(cacheKey, value, ttl) {
    if (cacheKey) {
      await setCache(cacheKey, value, ttl);
    }
  }

  /**
   * Generate cache key with optional location suffix
   * @private
   */
  _getCacheKey(base, locationId = null) {
    return locationId ? `${base}:loc${locationId}` : base;
  }

  /**
   * Add locationId to WHERE clause if provided
   * @private
   */
  _addLocationFilter(where, locationId = null) {
    if (locationId) {
      where.locationId = locationId;
    }
    return where;
  }

  /**
   * Get WHERE clause for active meters with consumption source
   * @private
   */
  _getActiveMeterWhere(locationId = null) {
    return this._addLocationFilter(
      {
        isInUse: true,
        status: 'ACTIVE',
        consumption_source: { not: null },
      },
      locationId
    );
  }

  /**
   * Get active meters with consumption source
   * @private
   */
  async _getActiveMetersWithSource(select, locationId = null) {
    return this.prisma.meters.findMany({
      where: this._getActiveMeterWhere(locationId),
      select,
    });
  }

  /**
   * Validate consumption source or throw error
   * @private
   */
  _validateSource(source) {
    if (!MeterConfigService.VALID_SOURCES.includes(source)) {
      throw new Error(
        `Invalid consumption source: ${source}. ` +
          `Valid sources: ${MeterConfigService.VALID_SOURCES.join(', ')}`
      );
    }
  }
}

export default MeterConfigService;
