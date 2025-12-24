import { PrismaClient } from '@prisma/client';
import { generateCacheKey, getCache, setCache, invalidatePattern } from '../utils/redisCache.js';

/**
 * TariffService - Manages tariff lookups and rate calculations
 *
 * Handles:
 * - Tariff retrieval based on category/connection type
 * - Rate calculations (slab-based and flat)
 * - Demand charge calculations
 * - Energy charge calculations
 */

class TariffService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  /**
   * Get applicable tariff for consumer
   * @param {string} category - Consumer category
   * @param {string} connectionType - Connection type
   * @param {Date} forDate - Date for tariff applicability
   * @returns {Promise<object|null>}
   */
  async getTariff(category, connectionType, forDate = new Date()) {
    const cacheKey = generateCacheKey('tariff', {
      category,
      connectionType,
      date: forDate.toISOString().split('T')[0],
    });

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      const mappedCategory = this._mapCategoryToEnum(category);
      const mappedConnectionType = this._mapConnectionTypeToEnum(connectionType);

      const tariff = await this.prisma.tariff.findFirst({
        where: {
          category: mappedCategory,
          connectionType: mappedConnectionType,
          valid_from: { lte: forDate },
          OR: [{ valid_to: null }, { valid_to: { gte: forDate } }],
        },
        include: {
          tariff_slabs: {
            orderBy: { slab_order: 'asc' },
          },
        },
        orderBy: { valid_from: 'desc' },
      });

      if (!tariff) {
        console.warn(
          `No tariff found for category: ${category}, connectionType: ${connectionType}`
        );
        return null;
      }

      const formattedTariff = {
        id: tariff.id,
        name: tariff.tariff_name,
        category: tariff.category,
        connectionType: tariff.connectionType,
        baseUnitRate: parseFloat(tariff.base_unit_rate),
        elecDutyUnitRate: parseFloat(tariff.elec_duty_unit_rate || 0),
        imsRate: parseFloat(tariff.ims || 0),
        normalDemandRate: parseFloat(tariff.normal_demand_rate || 0),
        penaltyDemandRate: parseFloat(tariff.penalty_demand_rate || 0),
        gst: parseFloat(tariff.gst || 0),
        minDemand: tariff.min_demand || 0,
        slabs: tariff.tariff_slabs.map(slab => ({
          order: slab.slab_order,
          limit: slab.unit_limit,
          rate: parseFloat(slab.unit_rate),
        })),
        validFrom: tariff.valid_from,
        validTo: tariff.valid_to,
      };

      // Cache for 1 hour (tariffs don't change frequently)
      await setCache(cacheKey, formattedTariff, 3600);

      return formattedTariff;
    } catch (error) {
      console.error('Error fetching tariff:', error);
      throw error;
    }
  }

  /**
   * Get all tariffs with optional filters
   * @param {object} filters - Filter criteria
   * @returns {Promise<array>}
   */
  async getAllTariffs(filters = {}) {
    const cacheKey = generateCacheKey('tariffs', filters);

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      const whereClause = { client_id: 1 };

      if (filters.type) whereClause.type = filters.type;
      if (filters.category) whereClause.category = this._mapCategoryToEnum(filters.category);
      if (filters.connectionType)
        whereClause.connectionType = this._mapConnectionTypeToEnum(filters.connectionType);

      const tariffs = await this.prisma.tariff.findMany({
        where: whereClause,
        include: {
          tariff_slabs: {
            orderBy: { slab_order: 'asc' },
          },
        },
        orderBy: [{ category: 'asc' }, { valid_from: 'desc' }],
      });

      const formattedTariffs = tariffs.map(tariff => ({
        id: tariff.id,
        name: tariff.tariff_name,
        category: tariff.category,
        connectionType: tariff.connectionType,
        type: tariff.type,
        baseUnitRate: parseFloat(tariff.base_unit_rate),
        slabs: tariff.tariff_slabs.map((slab, index) => {
          let range;
          if (index === 0) {
            range = `0-${slab.unit_limit}`;
          } else if (index === tariff.tariff_slabs.length - 1) {
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}+`;
          } else {
            const prevLimit = tariff.tariff_slabs[index - 1].unit_limit;
            range = `${prevLimit + 1}-${slab.unit_limit}`;
          }
          return {
            range,
            rate: parseFloat(slab.unit_rate),
          };
        }),
        validFrom: tariff.valid_from,
        validTo: tariff.valid_to,
      }));

      await setCache(cacheKey, formattedTariffs, 3600);

      return formattedTariffs;
    } catch (error) {
      console.error('Error fetching all tariffs:', error);
      throw error;
    }
  }

  /**
   * Calculate energy charges based on consumption and tariff
   * @param {number} consumption - Units consumed
   * @param {object} tariff - Tariff object
   * @param {number} rmd - Recorded maximum demand
   * @param {number} cmd - Contracted maximum demand
   * @returns {number} Energy charges
   */
  calculateEnergyCharges(consumption, tariff, rmd = 0, cmd = 0) {
    if (!consumption || consumption <= 0) return 0;

    // Calculate multiplier based on RMD exceeding CMD
    const multiplier = rmd > cmd ? this._getEnergyMultiplier(rmd, cmd) : 1.0;

    let energyCharges = 0;
    let remainingUnits = consumption;

    if (tariff.slabs && tariff.slabs.length > 0) {
      // Slab-based calculation
      for (const slab of tariff.slabs) {
        if (remainingUnits <= 0) break;

        const unitsInSlab = Math.min(remainingUnits, slab.limit);
        const slabRate = slab.rate + (tariff.elecDutyUnitRate || 0);
        energyCharges += unitsInSlab * slabRate;
        remainingUnits -= unitsInSlab;
      }

      // Handle remaining units beyond last slab
      if (remainingUnits > 0) {
        const lastSlab = tariff.slabs[tariff.slabs.length - 1];
        const lastSlabRate = lastSlab.rate + (tariff.elecDutyUnitRate || 0);
        energyCharges += remainingUnits * lastSlabRate;
      }
    } else {
      // Flat rate calculation
      const rate = tariff.baseUnitRate + (tariff.elecDutyUnitRate || 0);
      energyCharges = consumption * rate;
    }

    return parseFloat((energyCharges * multiplier).toFixed(2));
  }

  /**
   * Calculate demand charges
   * @param {number} bmd - Billable maximum demand
   * @param {number} rmd - Recorded maximum demand
   * @param {number} cmd - Contracted maximum demand
   * @param {object} tariff - Tariff object
   * @returns {number} Demand charges
   */
  calculateDemandCharges(bmd, rmd, cmd, tariff) {
    const rate = rmd < cmd ? tariff.normalDemandRate : tariff.penaltyDemandRate;
    return parseFloat((bmd * rate).toFixed(2));
  }

  /**
   * Calculate IMC (Infrastructure Maintenance Charge)
   * @param {number} consumption - Units consumed
   * @param {object} tariff - Tariff object
   * @returns {number} IMC charges
   */
  calculateIMCCharges(consumption, tariff) {
    const imsRate = tariff.imsRate || 0;
    const imcCharges = consumption * tariff.baseUnitRate * (imsRate / 100);
    return parseFloat(imcCharges.toFixed(2));
  }

  /**
   * Calculate contracted maximum demand (CMD)
   * @param {number} contractedDemand - Contracted demand
   * @returns {number} CMD (80% of contracted demand)
   */
  calculateCMD(contractedDemand) {
    return parseFloat((contractedDemand * 0.8).toFixed(2));
  }

  /**
   * Calculate billable maximum demand (BMD)
   * @param {number} rmd - Recorded maximum demand
   * @param {number} cmd - Contracted maximum demand
   * @returns {number} BMD (higher of CMD or RMD)
   */
  calculateBMD(rmd, cmd) {
    return parseFloat(Math.max(rmd, cmd).toFixed(2));
  }

  /**
   * Get energy multiplier based on RMD exceeding CMD
   * @private
   * @param {number} rmd - Recorded maximum demand
   * @param {number} cmd - Contracted maximum demand
   * @returns {number} Multiplier (1.0, 1.15, or 1.2)
   */
  _getEnergyMultiplier(rmd, cmd) {
    if (cmd === 0) return 1.0;

    const rmdPercentage = (rmd / cmd) * 100;

    if (rmdPercentage >= 200) return 1.2;
    if (rmdPercentage >= 120) return 1.15;
    return 1.0;
  }

  /**
   * Map category string to database enum
   * @private
   */
  _mapCategoryToEnum(category) {
    const categoryMap = {
      '33KV HT – Industrial': 'INDUSTRIAL',
      '33KV HT – Commercial': 'COMMERCIAL',
      '11KV HT – Commercial': 'COMMERCIAL',
      COMMERCIAL: 'COMMERCIAL',
      INDUSTRIAL: 'INDUSTRIAL',
      DOMESTIC: 'DOMESTIC',
      GOVERNMENT: 'GOVERNMENT',
    };
    return categoryMap[category] || 'COMMERCIAL';
  }

  /**
   * Map connection type string to database enum
   * @private
   */
  _mapConnectionTypeToEnum(connectionType) {
    const connectionMap = {
      '33KV HT – Industrial': 'HT_33KV',
      '33KV HT – Commercial': 'HT_33KV',
      '11KV HT – Commercial': 'HT_11KV',
      HT_11KV: 'HT_11KV',
      HT_33KV: 'HT_33KV',
      HT_66KV: 'HT_66KV',
    };
    return connectionMap[connectionType] || 'HT_11KV';
  }

  /**
   * Invalidate tariff cache
   * @param {string|null} category - Specific category or null for all
   */
  async invalidateCache(category = null) {
    if (category) {
      await invalidatePattern(`tariff:*category:${category}*`);
    } else {
      await invalidatePattern('tariff:*');
      await invalidatePattern('tariffs:*');
    }
  }
}

export default TariffService;
