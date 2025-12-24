import { PrismaClient } from '@prisma/client';
import { generateCacheKey, getCache, setCache, invalidatePattern } from '../utils/redisCache.js';

/**
 * BillingCalculationService - Handles billing calculations
 *
 * Responsible for:
 * - Total electricity charge calculations
 * - Demand charge calculations
 * - Energy charge calculations with multipliers
 * - IMC charge calculations
 * - Daily and monthly billing aggregations
 */

class BillingCalculationService {
  constructor(prisma, tariffService, consumptionService) {
    this.prisma = prisma;
    this.tariff = tariffService;
    this.consumption = consumptionService;
  }

  /**
   * Calculate total electricity charges for a consumer
   * @param {object} params - Calculation parameters
   * @returns {Promise<object>}
   */
  async calculateTotalCharges(params) {
    const { cd, rmd, consumption, category, connectionType, forDate = new Date() } = params;

    try {
      // Get tariff
      const tariff = await this.tariff.getTariff(category, connectionType, forDate);

      if (!tariff) {
        throw new Error(
          `No tariff found for category: ${category}, connectionType: ${connectionType}`
        );
      }

      // Calculate CMD and BMD
      const cmd = this.tariff.calculateCMD(cd);
      const bmd = this.tariff.calculateBMD(rmd, cmd);

      // Calculate charges
      const demandCharges = this.tariff.calculateDemandCharges(bmd, rmd, cmd, tariff);
      const energyCharges = this.tariff.calculateEnergyCharges(consumption, tariff, rmd, cmd);
      const imcCharges = this.tariff.calculateIMCCharges(consumption, tariff);
      const totalCharges = demandCharges + energyCharges + imcCharges;

      return {
        input: { cd, rmd, consumption, category, connectionType },
        calculations: {
          cmd: parseFloat(cmd.toFixed(2)),
          bmd: parseFloat(bmd.toFixed(2)),
          demandCharges: parseFloat(demandCharges.toFixed(2)),
          energyCharges: parseFloat(energyCharges.toFixed(2)),
          imcCharges: parseFloat(imcCharges.toFixed(2)),
          totalCharges: parseFloat(totalCharges.toFixed(2)),
        },
        tariff: {
          id: tariff.id,
          name: tariff.name,
          baseUnitRate: tariff.baseUnitRate,
          elecDutyUnitRate: tariff.elecDutyUnitRate,
          imsRate: tariff.imsRate,
          demandRate: rmd < cmd ? tariff.normalDemandRate : tariff.penaltyDemandRate,
        },
        metadata: {
          rmdPercentage: cmd > 0 ? parseFloat(((rmd / cmd) * 100).toFixed(2)) : 0,
          isExcessDemand: rmd > cmd,
          energyMultiplier: rmd > cmd ? this._getEnergyMultiplier(rmd, cmd) : 1.0,
        },
      };
    } catch (error) {
      console.error('[BillingCalculationService] Error calculating total charges:', error);
      throw error;
    }
  }

  /**
   * Calculate daily billing for a specific date
   * @param {string} targetDate - Date in YYYY-MM-DD format
   * @returns {Promise<object>}
   */
  async calculateDailyBilling(targetDate) {
    const cacheKey = generateCacheKey('daily_billing', { targetDate });

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      // Get consumption data
      const consumptionData = await this.consumption.getDailyConsumption(targetDate);

      // For simplified daily billing, use aggregate consumption
      // In production, you'd iterate through each consumer
      const avgConsumption =
        consumptionData.totalConsumption / Math.max(consumptionData.meterCount, 1);

      // Simplified billing calculation (you can enhance this to be per-consumer)
      const result = {
        targetDate,
        summary: {
          totalConsumers: consumptionData.meterCount,
          totalConsumption: consumptionData.totalConsumption,
          totalCharges: 0,
          averageCharges: 0,
        },
        consumers: [], // Can be populated with individual consumer billing
      };

      const ttl = this._isHistoricalDate(targetDate) ? 86400 : 300;
      await setCache(cacheKey, result, ttl);

      return result;
    } catch (error) {
      console.error('[BillingCalculationService] Error calculating daily billing:', error);
      throw error;
    }
  }

  /**
   * Calculate monthly billing
   * @param {number} targetMonth - Month (1-12)
   * @param {number} targetYear - Year
   * @returns {Promise<object>}
   */
  async calculateMonthlyBilling(targetMonth, targetYear) {
    const cacheKey = generateCacheKey('monthly_billing', {
      month: targetMonth,
      year: targetYear,
    });

    const cached = await getCache(cacheKey);
    if (cached) return cached;

    try {
      // Get consumption data
      const consumptionData = await this.consumption.getMonthlyConsumption(targetMonth, targetYear);

      const result = {
        targetMonth,
        targetYear,
        summary: {
          totalConsumers: consumptionData.meterCount,
          totalConsumption: parseFloat(consumptionData.totalConsumption.toFixed(2)),
          totalCharges: 0,
          averageCharges: 0,
        },
        consumers: [],
      };

      const ttl = this._isCurrentMonth(targetMonth, targetYear) ? 300 : 3600;
      await setCache(cacheKey, result, ttl);

      return result;
    } catch (error) {
      console.error('[BillingCalculationService] Error calculating monthly billing:', error);
      throw error;
    }
  }

  /**
   * Get energy multiplier based on RMD exceeding CMD
   * @private
   */
  _getEnergyMultiplier(rmd, cmd) {
    if (cmd === 0) return 1.0;

    const rmdPercentage = (rmd / cmd) * 100;

    if (rmdPercentage >= 200) return 1.2;
    if (rmdPercentage >= 120) return 1.15;
    return 1.0;
  }

  /**
   * Check if date is historical
   * @private
   */
  _isHistoricalDate(dateString) {
    const date = new Date(dateString);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    return date < yesterday;
  }

  /**
   * Check if month is current month
   * @private
   */
  _isCurrentMonth(month, year) {
    const now = new Date();
    return now.getMonth() + 1 === month && now.getFullYear() === year;
  }

  /**
   * Invalidate billing cache
   */
  async invalidateCache() {
    await invalidatePattern('*billing*');
  }
}

export default BillingCalculationService;
