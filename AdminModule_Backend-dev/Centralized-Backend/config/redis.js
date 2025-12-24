import { createClient } from 'redis';

/**
 * Redis Client Configuration
 * Handles connection, error handling, and automatic reconnection
 */

let redisClient = null;

/**
 * Initialize Redis client
 * @returns {Promise<RedisClient>} Redis client instance
 */
const initRedis = async () => {
  try {
    // Create Redis client with connection options
    redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: retries => {
          if (retries > 10) {
            console.error('Redis reconnection attempts exceeded');
            return new Error('Redis reconnection failed');
          }
          return Math.min(retries * 100, 3000);
        },
      },
    });

    // Error event handler
    redisClient.on('error', err => {
      console.error('Redis Client Error:', err);
    });

    // Connection event handlers
    redisClient.on('connect', () => {
      console.log('🔴 Redis client connecting...');
    });

    redisClient.on('ready', () => {
      console.log('✅ Redis client connected and ready');
    });

    redisClient.on('reconnecting', () => {
      console.log('🔄 Redis client reconnecting...');
    });

    redisClient.on('end', () => {
      console.log('❌ Redis client connection ended');
    });

    // Connect to Redis
    await redisClient.connect();

    return redisClient;
  } catch (error) {
    console.error('Failed to initialize Redis client:', error);
    // Return null if Redis is not available (graceful degradation)
    return null;
  }
};

/**
 * Get Redis client instance
 * @returns {RedisClient|null} Redis client or null if not initialized
 */
const getRedisClient = () => {
  return redisClient;
};

/**
 * Check if Redis is available
 * @returns {boolean} True if Redis is connected
 */
const isRedisAvailable = () => {
  return redisClient !== null && redisClient.isReady;
};

/**
 * Close Redis connection
 */
const closeRedis = async () => {
  try {
    if (redisClient) {
      await redisClient.quit();
      redisClient = null;
      console.log('Redis connection closed');
    }
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
};

export { initRedis, getRedisClient, isRedisAvailable, closeRedis };
