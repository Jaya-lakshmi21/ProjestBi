import prisma from '../config/prisma.js';
import {
  getCachedConfig,
  setCachedConfig,
  deleteCachedConfig,
  deleteAllVersions,
} from './configCacheService.js';

// Helper to parse JSON safely
const parseJSON = value => {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

/**
 * Create a new configuration
 * @param {string} configKey - Configuration key
 * @param {string} configValue - Configuration value
 * @param {string} tenantId - Tenant identifier
 * @param {number} version - Configuration version (default: 1)
 * @returns {Promise<Object>} Created configuration
 */
const createConfig = async (configKey, configValue, tenantId, version = 1) => {
  const config = await prisma.configs.create({
    data: { configKey, configValue, tenantId, version },
  });
  await setCachedConfig(tenantId, configKey, configValue, version);
  return config;
};

/**
 * Get configuration by key and tenant (with cache-first approach)
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @param {number} version - Configuration version (default: 1)
 * @returns {Promise<Object|null>} Configuration or null if not found
 */
const getConfig = async (tenantId, configKey, version = 1) => {
  const cachedValue = await getCachedConfig(tenantId, configKey, version);
  if (cachedValue !== null) {
    return { configKey, configValue: cachedValue, tenantId, version, cached: true };
  }

  const config = await prisma.configs.findUnique({
    where: { tenantId_configKey_version: { tenantId, configKey, version } },
  });

  if (config) {
    await setCachedConfig(tenantId, configKey, config.configValue, version);
    return { ...config, cached: false };
  }

  return null;
};

/**
 * Update existing configuration with version tracking
 * Creates a new version while keeping the old one
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @param {string} configValue - New configuration value
 * @returns {Promise<Object>} Updated configuration with version history
 */
const updateConfig = async (tenantId, configKey, configValue) => {
  try {
    // Get the latest version
    const latestConfig = await prisma.configs.findFirst({
      where: {
        tenantId,
        configKey,
      },
      orderBy: {
        version: 'desc',
      },
    });

    // Calculate new version
    const newVersion = latestConfig ? latestConfig.version + 1 : 1;

    // Create new version (keep old versions for audit trail)
    const newConfig = await prisma.configs.create({
      data: {
        configKey,
        configValue,
        tenantId,
        version: newVersion,
      },
    });

    // Update cache with new version
    await setCachedConfig(tenantId, configKey, configValue, newVersion);

    // Also update cache for version 1 to point to latest (for backwards compatibility)
    if (newVersion !== 1) {
      await setCachedConfig(tenantId, configKey, configValue, 1, 86400); // 24 hour TTL for legacy
    }

    const versions = await prisma.configs.findMany({
      where: { tenantId, configKey },
      orderBy: { version: 'desc' },
      select: { id: true, version: true, configValue: true, updatedAt: true },
    });

    return {
      id: newConfig.id,
      configKey: newConfig.configKey,
      configValue: parseJSON(newConfig.configValue),
      rawConfigValue: newConfig.configValue,
      tenantId: newConfig.tenantId,
      version: newConfig.version,
      updatedAt: newConfig.updatedAt,
      versionHistory: versions.map(v => ({ ...v, parsedValue: parseJSON(v.configValue) })),
      previousVersion: latestConfig?.version || null,
      totalVersions: versions.length,
    };
  } catch (error) {
    console.error('Error updating config:', error);
    throw error;
  }
};

/**
 * Delete configuration
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @param {number} version - Configuration version (default: 1)
 * @returns {Promise<Object>} Deleted configuration
 */
const deleteConfig = async (tenantId, configKey, version = 1) => {
  const config = await prisma.configs.delete({
    where: { tenantId_configKey_version: { tenantId, configKey, version } },
  });
  await deleteCachedConfig(tenantId, configKey, version);
  return config;
};

/**
 * List all configurations for a tenant
 * @param {string} tenantId - Tenant identifier
 * @param {number} skip - Number of records to skip (for pagination)
 * @param {number} take - Number of records to take (for pagination)
 * @returns {Promise<Object>} List of configurations with pagination metadata
 */
const listConfigs = async (tenantId, skip = 0, take = 100) => {
  const [data, total] = await Promise.all([
    prisma.configs.findMany({ where: { tenantId }, skip, take, orderBy: { updatedAt: 'desc' } }),
    prisma.configs.count({ where: { tenantId } }),
  ]);
  return { data, total, skip, take };
};

/**
 * Get all versions of a configuration key for a tenant
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @returns {Promise<Array>} Array of configurations
 */
const getConfigVersions = async (tenantId, configKey) =>
  prisma.configs.findMany({
    where: { tenantId, configKey },
    orderBy: { version: 'desc' },
  });

/**
 * Delete all versions of a configuration key for a tenant
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @returns {Promise<number>} Number of deleted configurations
 */
const deleteAllConfigVersions = async (tenantId, configKey) => {
  const result = await prisma.configs.deleteMany({ where: { tenantId, configKey } });
  await deleteAllVersions(tenantId, configKey);
  return result.count;
};

/**
 * Rollback configuration to a previous version
 * Creates a new version capturing current state, then restores from target version
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @param {number} targetVersion - Version to rollback to
 * @returns {Promise<Object>} Rolled back configuration with history
 */
const rollbackConfig = async (tenantId, configKey, targetVersion) => {
  const result = await prisma.$transaction(async tx => {
    const currentConfig = await tx.configs.findFirst({
      where: { tenantId, configKey },
      orderBy: { version: 'desc' },
    });

    if (!currentConfig) throw new Error('Configuration not found');
    if (currentConfig.version === targetVersion) {
      return { ...currentConfig, message: 'Already on target version', versionHistory: null };
    }

    const targetConfig = await tx.configs.findUnique({
      where: { tenantId_configKey_version: { tenantId, configKey, version: targetVersion } },
    });

    if (!targetConfig) throw new Error(`Version ${targetVersion} not found`);

    const backupVersion = currentConfig.version + 1;
    await tx.configs.create({
      data: { configKey, configValue: currentConfig.configValue, tenantId, version: backupVersion },
    });

    const rollbackVersion = backupVersion + 1;
    const rollbackConfig = await tx.configs.create({
      data: {
        configKey,
        configValue: targetConfig.configValue,
        tenantId,
        version: rollbackVersion,
      },
    });

    const versions = await tx.configs.findMany({
      where: { tenantId, configKey },
      orderBy: { version: 'desc' },
    });

    return {
      ...rollbackConfig,
      rollbackDetails: {
        previousVersion: currentConfig.version,
        rollbackToVersion: targetVersion,
        backupVersion,
        newVersion: rollbackVersion,
      },
      versionHistory: versions,
    };
  });

  await setCachedConfig(tenantId, configKey, result.configValue, result.version);
  return result;
};

/**
 * Rollback to previous version (one version back)
 * @param {string} tenantId - Tenant identifier
 * @param {string} configKey - Configuration key
 * @returns {Promise<Object>} Rolled back configuration
 */
const rollbackToPrevious = async (tenantId, configKey) => {
  const currentConfig = await prisma.configs.findFirst({
    where: { tenantId, configKey },
    orderBy: { version: 'desc' },
  });

  if (!currentConfig) throw new Error('Configuration not found');
  if (currentConfig.version === 1) throw new Error('Cannot rollback: already at first version');

  return rollbackConfig(tenantId, configKey, currentConfig.version - 1);
};

export {
  createConfig,
  getConfig,
  updateConfig,
  deleteConfig,
  listConfigs,
  getConfigVersions,
  deleteAllConfigVersions,
  rollbackConfig,
  rollbackToPrevious,
};
