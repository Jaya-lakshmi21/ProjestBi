import PrepaidBillingDB from '../models/PrepaidBillingDB.js';
import PaginationService from '../utils/Pagination.js';
import { getOrSet, generateCacheKey } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getPrepaidBillingStats = async (req, res) => {
  try {
    // Cache prepaid billing stats (5 minutes TTL)
    const cacheKey = generateCacheKey('prepaid-billing:stats');
    const result = await getOrSet(
      cacheKey,
      async () => {
        const stats = await PrepaidBillingDB.getPrepaidBillingStats();
        return {
          success: true,
          data: stats,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: 'Prepaid billing statistics retrieved successfully',
    });
  } catch (error) {
    console.error('getPrepaidBillingStats: Error fetching prepaid billing stats:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Prepaid Billing Stats');
  }
};

export const getPrepaidBillingTable = async (req, res) => {
  try {
    const { page, pageSize } = PaginationService.validatePaginationParams(
      req.query.page,
      req.query.pageSize,
      req.query.limit
    );
    const limit = pageSize; // Keep for backward compatibility with PrepaidBillingDB
    const filters = {
      status: req.query.status,
      consumerNumber: req.query.consumerNumber,
      accountNumber: req.query.accountNumber,
    };

    // Cache key with filters (2 minutes TTL)
    const cacheKey = generateCacheKey('prepaid-billing:table', { ...filters, page, limit });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const billingData = await PrepaidBillingDB.getPrepaidBillingTable(page, limit, filters);
        return billingData;
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Prepaid billing table retrieved successfully',
    });
  } catch (error) {
    console.error('❌ getPrepaidBillingTable: Error fetching prepaid billing table:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Prepaid Billing Table');
  }
};
