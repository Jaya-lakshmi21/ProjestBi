import { getRedisClient, isRedisAvailable } from '../config/redis.js';

const generateConfigKey = (tenantId, configKey, version = 1) =>
  `tenant:${tenantId}:config:${configKey}:v${version}`;

const getCachedConfig = async (tenantId, configKey, version = 1) => {
  if (!isRedisAvailable()) return null;
  try {
    return await getRedisClient().get(generateConfigKey(tenantId, configKey, version));
  } catch (error) {
    console.error('Error getting cached config:', error);
    return null;
  }
};

const setCachedConfig = async (tenantId, configKey, configValue, version = 1, ttl = 3600) => {
  if (!isRedisAvailable()) return false;
  try {
    await getRedisClient().setEx(generateConfigKey(tenantId, configKey, version), ttl, configValue);
    return true;
  } catch (error) {
    console.error('Error setting cached config:', error);
    return false;
  }
};

const deleteCachedConfig = async (tenantId, configKey, version = 1) => {
  if (!isRedisAvailable()) return false;
  try {
    await getRedisClient().del(generateConfigKey(tenantId, configKey, version));
    return true;
  } catch (error) {
    console.error('Error deleting cached config:', error);
    return false;
  }
};

const deleteAllVersions = async (tenantId, configKey) => {
  if (!isRedisAvailable()) return 0;
  try {
    const redis = getRedisClient();
    const keys = await redis.keys(`tenant:${tenantId}:config:${configKey}:v*`);
    if (keys.length > 0) await redis.del(keys);
    return keys.length;
  } catch (error) {
    console.error('Error deleting cached config versions:', error);
    return 0;
  }
};

const invalidateTenantCache = async tenantId => {
  if (!isRedisAvailable()) return 0;
  try {
    const redis = getRedisClient();
    const keys = await redis.keys(`tenant:${tenantId}:config:*`);
    if (keys.length > 0) await redis.del(keys);
    return keys.length;
  } catch (error) {
    console.error('Error invalidating tenant cache:', error);
    return 0;
  }
};

export {
  generateConfigKey,
  getCachedConfig,
  setCachedConfig,
  deleteCachedConfig,
  deleteAllVersions,
  invalidateTenantCache,
};
