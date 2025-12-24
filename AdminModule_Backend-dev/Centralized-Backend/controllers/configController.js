import {
  createConfig,
  getConfig,
  updateConfig,
  deleteConfig,
  listConfigs,
  getConfigVersions,
  deleteAllConfigVersions,
  rollbackConfig,
  rollbackToPrevious,
} from '../services/configService.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import {
  publishConfigCreated,
  publishConfigUpdated,
  publishConfigDeleted,
  publishConfigRolledBack,
} from '../services/configPubSub.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';

// Helper: Get trace ID from request
const getTraceId = req => req.headers['x-trace-id'] || null;

// Helper: Sanitize and validate config value
const sanitizeConfigValue = (configValue, traceId, res) => {
  if (typeof configValue === 'object') return JSON.stringify(configValue);
  if (typeof configValue === 'string') {
    try {
      JSON.parse(configValue);
      return configValue;
    } catch {
      ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_JSON',
        message: 'configValue must be valid JSON',
        hint: 'Please provide a valid JSON string or object',
        traceId,
      });
      return null;
    }
  }
  return configValue;
};

// Helper: Parse JSON safely
const parseJSON = value => {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export const createConfigs = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { configKey, configValue, tenantId, version } = req.body;

    if (!configKey || !configValue || !tenantId) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Missing required fields: configKey, configValue, and tenantId are required',
        hint: 'Please provide all required fields',
        fieldErrors: [
          { field: 'configKey', message: configKey ? '' : 'configKey is required' },
          { field: 'configValue', message: configValue ? '' : 'configValue is required' },
          { field: 'tenantId', message: tenantId ? '' : 'tenantId is required' },
        ].filter(err => err.message),
        traceId,
      });
    }

    const sanitized = sanitizeConfigValue(configValue, traceId, res);
    if (sanitized === null) return;

    const config = await createConfig(configKey, sanitized, tenantId, version || 1);
    await publishConfigCreated(config, traceId);

    // Invalidate config-related caches
    await invalidatePattern(`config:${tenantId}:*`);

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: config,
      message: 'Configuration created successfully',
      traceId,
    });
  } catch (error) {
    console.error('Create config error:', error);
    return ResponseUtils.handleControllerError(error, res, 'createConfig', traceId);
  }
};

export const getConfigByKey = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;
    const version = parseInt(req.query.version) || 1;

    // Cache config by key (10 minutes TTL - configs don't change often)
    const cacheKey = generateCacheKey(`config:${tenantId}:${configKey}`, { version });
    const cachedConfig = await getOrSet(
      cacheKey,
      async () => {
        return await getConfig(tenantId, configKey, version);
      },
      600
    ); // Cache for 10 minutes

    const config = cachedConfig;

    if (!config) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Configuration not found',
        hint: 'Please verify the tenantId, configKey, and version',
        traceId,
      });
    }

    const responseData = {
      configKey: config.configKey,
      configValue: parseJSON(config.configValue),
      tenantId: config.tenantId,
      version: config.version,
      updatedAt: config.updatedAt,
      cached: config.cached || false,
    };

    return ResponseUtils.sendSuccess(res, {
      data: responseData,
      message: 'Configuration retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get config error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getConfig', traceId);
  }
};

export const updateConfigByKey = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;
    let { configValue } = req.body;

    if (!configValue) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'configValue is required',
        hint: 'Please provide the new configuration value',
        traceId,
      });
    }

    const sanitized = sanitizeConfigValue(configValue, traceId, res);
    if (sanitized === null) return;

    const existingConfig = await getConfig(tenantId, configKey, 1);

    if (!existingConfig) {
      const config = await createConfig(configKey, sanitized, tenantId, 1);
      await publishConfigCreated(config, traceId);
      return ResponseUtils.sendSuccess(res, {
        statusCode: 201,
        data: config,
        message: 'Configuration created successfully',
        traceId,
      });
    } else {
      const previousVersion = existingConfig.version;
      const config = await updateConfig(tenantId, configKey, sanitized);
      await publishConfigUpdated(config, previousVersion, traceId);

      // Invalidate config-related caches
      await invalidatePattern(`config:${tenantId}:${configKey}*`);
      return ResponseUtils.sendSuccess(res, {
        data: config,
        message: `Configuration updated successfully. New version: ${config.version}`,
        traceId,
      });
    }
  } catch (error) {
    console.error('Update config error:', error);
    return ResponseUtils.handleControllerError(error, res, 'updateConfig', traceId);
  }
};

export const deleteConfigByKey = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;
    const version = parseInt(req.query.version) || 1;

    const config = await deleteConfig(tenantId, configKey, version);
    await publishConfigDeleted(config, traceId);

    // Invalidate config-related caches
    await invalidatePattern(`config:${tenantId}:${configKey}*`);

    return ResponseUtils.sendSuccess(res, {
      data: config,
      message: 'Configuration deleted successfully',
      traceId,
    });
  } catch (error) {
    console.error('Delete config error:', error);

    if (error.code === 'P2025') {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Configuration not found',
        hint: 'Please verify the tenantId, configKey, and version',
        traceId,
      });
    }

    return ResponseUtils.handleControllerError(error, res, 'deleteConfig', traceId);
  }
};

export const listConfigsForTenant = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId } = req.params;
    const skip = parseInt(req.query.skip) || 0;
    const take = parseInt(req.query.take) || 100;

    // Cache config list (5 minutes TTL)
    const cacheKey = generateCacheKey(`config:${tenantId}:list`, { skip, take });
    const result = await getOrSet(
      cacheKey,
      async () => {
        return await listConfigs(tenantId, skip, take);
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: ResponseUtils.paginationMeta({
        currentPage: Math.floor(skip / take) + 1,
        pageSize: take,
        totalCount: result.total,
      }),
      message: 'Configurations retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('List configs error:', error);
    return ResponseUtils.handleControllerError(error, res, 'listConfigs', traceId);
  }
};

export const getConfigVersionsByKey = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;

    // Cache config versions (5 minutes TTL)
    const cacheKey = generateCacheKey(`config:${tenantId}:${configKey}:versions`);
    const versions = await getOrSet(
      cacheKey,
      async () => {
        return await getConfigVersions(tenantId, configKey);
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: {
        configKey,
        tenantId,
        totalVersions: versions.length,
        versions: versions.map(v => ({
          id: v.id,
          version: v.version,
          configValue: parseJSON(v.configValue),
          rawConfigValue: v.configValue,
          updatedAt: v.updatedAt,
          tenantId: v.tenantId,
          configKey: v.configKey,
        })),
      },
      message: 'Configuration version history retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get config versions error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getConfigVersions', traceId);
  }
};

export const deleteAllVersions = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;
    const count = await deleteAllConfigVersions(tenantId, configKey);

    // Invalidate config-related caches
    await invalidatePattern(`config:${tenantId}:${configKey}*`);

    return ResponseUtils.sendSuccess(res, {
      data: { deletedCount: count },
      message: `Deleted ${count} configuration version(s) successfully`,
      traceId,
    });
  } catch (error) {
    console.error('Delete all versions error:', error);
    return ResponseUtils.handleControllerError(error, res, 'deleteAllVersions', traceId);
  }
};

export const rollbackConfigByKey = async (req, res) => {
  const traceId = getTraceId(req);

  try {
    const { tenantId, configKey } = req.params;
    const { version } = req.body;
    const action = req.query.action || 'rollback';

    let result;
    if (action === 'previous') {
      result = await (version
        ? rollbackConfig(tenantId, configKey, parseInt(version))
        : rollbackToPrevious(tenantId, configKey));
    } else {
      if (!version) {
        return ResponseUtils.sendError(res, {
          statusCode: 400,
          code: 'BAD_REQUEST',
          message: 'version is required when action is "rollback"',
          hint: 'Please provide the target version to rollback to, or use ?action=previous',
          traceId,
        });
      }
      result = await rollbackConfig(tenantId, configKey, parseInt(version));
    }

    await publishConfigRolledBack(result, result.rollbackDetails, traceId);

    // Invalidate config-related caches
    await invalidatePattern(`config:${tenantId}:${configKey}*`);

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: `Configuration rolled back successfully to version ${result.rollbackDetails?.rollbackToVersion || result.version}`,
      traceId,
    });
  } catch (error) {
    console.error('Rollback config error:', error);

    if (error.message.includes('not found')) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: error.message,
        hint: 'Please verify the tenantId, configKey, and version',
        traceId,
      });
    }

    if (error.message.includes('first version')) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'CANNOT_ROLLBACK',
        message: error.message,
        traceId,
      });
    }

    return ResponseUtils.handleControllerError(error, res, 'rollbackConfig', traceId);
  }
};
