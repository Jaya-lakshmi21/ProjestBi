/**
 * Redis Cache Utility
 *
 * Provides a simple interface for caching data in Redis with TTL support
 * Gracefully degrades if Redis is unavailable
 */

import { getRedisClient, isRedisAvailable } from '../config/redis.js';

/**
 * Generate cache key from prefix and parameters
 * @param {string} prefix - Cache key prefix
 * @param {object} params - Parameters to include in key
 * @returns {string} Cache key
 */
export const generateCacheKey = (prefix, params = {}) => {
  const sortedParams = Object.keys(params)
    .sort()
    .map(key => `${key}:${String(params[key])}`)
    .join('|');
  return sortedParams ? `${prefix}:${sortedParams}` : prefix;
};

/**
 * Get value from Redis cache
 * @param {string} key - Cache key
 * @returns {Promise<any|null>} Cached value or null
 */
export const getCache = async key => {
  try {
    if (!isRedisAvailable()) {
      return null;
    }

    const redisClient = getRedisClient();
    const cached = await redisClient.get(key);

    if (!cached) {
      return null;
    }

    try {
      return JSON.parse(cached);
    } catch (parseError) {
      console.error(`[CACHE] Error parsing cached value for key ${key}:`, parseError);
      // Delete corrupted cache entry
      await redisClient.del(key).catch(() => {});
      return null;
    }
  } catch (error) {
    console.error(`[CACHE] Error getting key ${key}:`, error);
    return null; // Return null on error (graceful degradation)
  }
};

/**
 * Set value in Redis cache with TTL
 * @param {string} key - Cache key
 * @param {any} value - Value to cache
 * @param {number} ttlSeconds - Time to live in seconds (default: 300 = 5 minutes)
 * @returns {Promise<boolean>} Success status
 */
export const setCache = async (key, value, ttlSeconds = 300) => {
  try {
    if (!isRedisAvailable()) {
      return false;
    }

    const redisClient = getRedisClient();
    const serialized = JSON.stringify(value);

    if (ttlSeconds > 0) {
      await redisClient.setEx(key, ttlSeconds, serialized);
    } else {
      await redisClient.set(key, serialized);
    }

    return true;
  } catch (error) {
    console.error(`[CACHE] Error setting key ${key}:`, error);
    return false; // Return false on error (graceful degradation)
  }
};

/**
 * Delete specific key from cache
 * @param {string} key - Cache key
 * @returns {Promise<boolean>} Success status
 */
export const deleteCache = async key => {
  try {
    if (!isRedisAvailable()) {
      return false;
    }

    const redisClient = getRedisClient();
    const result = await redisClient.del(key);
    return result > 0;
  } catch (error) {
    console.error(`[CACHE] Error deleting key ${key}:`, error);
    return false;
  }
};

/**
 * Delete all keys matching pattern
 * @param {string} pattern - Pattern to match (e.g., "dashboard:*")
 * @returns {Promise<number>} Number of keys deleted
 */
export const deleteCachePattern = async pattern => {
  try {
    if (!isRedisAvailable()) {
      return 0;
    }

    const redisClient = getRedisClient();
    const keys = await redisClient.keys(pattern);

    if (keys.length === 0) {
      return 0;
    }

    const result = await redisClient.del(keys);
    return result;
  } catch (error) {
    console.error(`[CACHE] Error deleting pattern ${pattern}:`, error);
    return 0;
  }
};

/**
 * Get or set pattern - executes function if cache miss
 * @param {string} key - Cache key
 * @param {function} fn - Async function to execute on cache miss
 * @param {number} ttlSeconds - TTL in seconds (default: 300)
 * @returns {Promise<any>} Cached or fresh value
 */
export const getOrSet = async (key, fn, ttlSeconds = 300) => {
  try {
    // Try cache first
    const cached = await getCache(key);
    if (cached !== null) {
      return cached;
    }

    // Cache miss - execute function
    const value = await fn();

    // Store in cache (don't wait for it)
    setCache(key, value, ttlSeconds).catch(err => {
      console.error(`[CACHE] Failed to cache key ${key}:`, err);
    });

    return value;
  } catch (error) {
    console.error(`[CACHE] Error in getOrSet for key ${key}:`, error);
    // On error, try to execute function directly
    try {
      return await fn();
    } catch (fnError) {
      throw fnError;
    }
  }
};

/**
 * Invalidate cache by pattern
 * Useful for clearing related caches when data is updated
 * @param {string} pattern - Pattern to match (e.g., "dashboard:*")
 * @returns {Promise<number>} Number of keys invalidated
 */
export const invalidatePattern = async pattern => {
  return await deleteCachePattern(pattern);
};

/**
 * Cache middleware for Express routes
 * Automatically caches successful GET responses
 * @param {object} options - Cache options
 * @param {number} options.ttlSeconds - Cache TTL in seconds (default: 300)
 * @param {function} options.keyGenerator - Custom key generator function
 * @returns {Express middleware}
 */
export const cacheMiddleware = (options = {}) => {
  const { ttlSeconds = 300, keyGenerator } = options;

  return async (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    try {
      // Generate cache key
      const cacheKey = keyGenerator
        ? keyGenerator(req)
        : generateCacheKey(`route:${req.path}`, {
            ...req.query,
            ...req.params,
            userId: req.user?.userId,
            appId: req.user?.appId,
          });

      // Try to get from cache
      const cached = await getCache(cacheKey);

      if (cached !== null) {
        // Cache hit - return cached response
        return res.json(cached);
      }

      // Cache miss - intercept response
      const originalJson = res.json.bind(res);
      res.json = function (data) {
        // Cache successful responses
        if (res.statusCode === 200 && data?.success !== false) {
          setCache(cacheKey, data, ttlSeconds).catch(err => {
            console.error(`[CACHE] Failed to cache response:`, err);
          });
        }

        return originalJson(data);
      };

      next();
    } catch (error) {
      console.error('[CACHE] Middleware error:', error);
      next(); // Continue without caching on error
    }
  };
};

/**
 * Cache statistics
 * @returns {Promise<object>} Cache statistics
 */
export const getCacheStats = async () => {
  try {
    if (!isRedisAvailable()) {
      return {
        available: false,
        message: 'Redis not available',
      };
    }

    const redisClient = getRedisClient();
    const info = await redisClient.info('stats');
    const memory = await redisClient.info('memory');

    // Parse info
    const parseInfo = infoString => {
      const parsed = {};
      infoString.split('\r\n').forEach(line => {
        const match = line.match(/^([^:]+):(.+)$/);
        if (match) {
          parsed[match[1]] = match[2];
        }
      });
      return parsed;
    };

    const statsInfo = parseInfo(info);
    const memoryInfo = parseInfo(memory);

    const hits = parseInt(statsInfo.keyspace_hits || '0', 10);
    const misses = parseInt(statsInfo.keyspace_misses || '0', 10);
    const total = hits + misses;
    const hitRate = total > 0 ? ((hits / total) * 100).toFixed(2) : '0.00';

    return {
      available: true,
      hits,
      misses,
      total,
      hitRate: `${hitRate}%`,
      usedMemory: `${(parseInt(memoryInfo.used_memory || '0', 10) / 1024 / 1024).toFixed(2)} MB`,
    };
  } catch (error) {
    console.error('[CACHE] Error getting stats:', error);
    return {
      available: false,
      error: error.message,
    };
  }
};
