import express from 'express';
import { getRedisClient, isRedisAvailable } from '../config/redis.js';

const router = express.Router();

/**
 * @swagger
 * /api/redis/ping:
 *   get:
 *     summary: Redis ping
 *     description: Check Redis connection status and latency
 *     tags: [Redis]
 *     responses:
 *       200:
 *         description: Redis is connected and responding
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 status:
 *                   type: string
 *                   example: "connected"
 *                 data:
 *                   type: object
 *                   properties:
 *                     pong:
 *                       type: string
 *                       example: "PONG"
 *                     latency:
 *                       type: string
 *                       example: "5ms"
 *                     redisVersion:
 *                       type: string
 *                       example: "7.0.0"
 *       503:
 *         description: Redis is not available
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 status:
 *                   type: string
 *                   example: "unavailable"
 */
/**
 * Redis Health Check Endpoint
 * GET /api/redis/ping
 *
 * Checks Redis connection status and latency
 */
router.get('/ping', async (req, res) => {
  try {
    // Check if Redis client exists
    const redisClient = getRedisClient();

    if (!redisClient) {
      return res.status(503).json({
        success: false,
        status: 'unavailable',
        message: 'Redis client not initialized',
        timestamp: new Date().toISOString(),
      });
    }

    // Check if Redis is ready
    if (!isRedisAvailable()) {
      return res.status(503).json({
        success: false,
        status: 'disconnected',
        message: 'Redis is not connected',
        timestamp: new Date().toISOString(),
      });
    }

    // Perform PING command to check latency
    const startTime = Date.now();
    const pong = await redisClient.ping();
    const latency = Date.now() - startTime;

    // Get Redis info
    const info = await redisClient.info('server');
    const memoryInfo = await redisClient.info('memory');

    // Extract Redis version from info
    const versionMatch = info.match(/redis_version:([^\r\n]+)/);
    const redisVersion = versionMatch ? versionMatch[1].trim() : 'unknown';

    // Extract used memory
    const usedMemoryMatch = memoryInfo.match(/used_memory:([^\r\n]+)/);
    const usedMemory = usedMemoryMatch ? usedMemoryMatch[1].trim() : 'unknown';

    return res.status(200).json({
      success: true,
      status: 'connected',
      message: 'Redis is connected and responding',
      data: {
        pong, // Should be "PONG"
        latency: `${latency}ms`,
        redisVersion,
        usedMemory: `${(parseInt(usedMemory) / 1024 / 1024).toFixed(2)} MB`,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Redis ping error:', error);
    return res.status(503).json({
      success: false,
      status: 'error',
      message: 'Redis connection error',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * @swagger
 * /api/redis/status:
 *   get:
 *     summary: Get Redis status
 *     description: Returns detailed Redis connection status and statistics
 *     tags: [Redis]
 *     responses:
 *       200:
 *         description: Redis status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 status:
 *                   type: string
 *                   example: "connected"
 *                 data:
 *                   type: object
 *                   properties:
 *                     connected:
 *                       type: boolean
 *                       example: true
 *                     server:
 *                       type: object
 *                     stats:
 *                       type: object
 *                     memory:
 *                       type: object
 *       503:
 *         description: Redis is not available
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 status:
 *                   type: string
 *                   example: "not_initialized"
 */
/**
 * Redis Status Endpoint
 * GET /api/redis/status
 *
 * Returns detailed Redis connection status
 */
router.get('/status', async (req, res) => {
  try {
    const redisClient = getRedisClient();
    const available = isRedisAvailable();

    if (!redisClient) {
      return res.status(503).json({
        success: false,
        status: 'not_initialized',
        message: 'Redis client not initialized',
        timestamp: new Date().toISOString(),
      });
    }

    // Get connection info
    const info = await redisClient.info('server');
    const stats = await redisClient.info('stats');
    const memory = await redisClient.info('memory');

    // Parse Redis info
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

    const serverInfo = parseInfo(info);
    const statsInfo = parseInfo(stats);
    const memoryInfo = parseInfo(memory);

    return res.status(200).json({
      success: true,
      status: available ? 'connected' : 'disconnected',
      data: {
        connected: available,
        server: {
          version: serverInfo.redis_version || 'unknown',
          mode: serverInfo.redis_mode || 'unknown',
          os: serverInfo.os || 'unknown',
          uptime: serverInfo.uptime_in_seconds || 0,
        },
        stats: {
          totalConnections: statsInfo.total_connections_received || 0,
          commandsProcessed: statsInfo.total_commands_processed || 0,
          keyspaceHits: statsInfo.keyspace_hits || 0,
          keyspaceMisses: statsInfo.keyspace_misses || 0,
          cacheHitRatio: (() => {
            const hits = parseInt(statsInfo.keyspace_hits || '0', 10);
            const misses = parseInt(statsInfo.keyspace_misses || '0', 10);
            const total = hits + misses;
            return total > 0 ? parseFloat(((hits / total) * 100).toFixed(2)) : 0;
          })(),
          cacheHitRatioStatus: (() => {
            const hits = parseInt(statsInfo.keyspace_hits || '0', 10);
            const misses = parseInt(statsInfo.keyspace_misses || '0', 10);
            const total = hits + misses;
            if (total === 0) return 'no_data';
            const ratio = (hits / total) * 100;
            return ratio >= 70 ? 'excellent' : ratio >= 50 ? 'good' : 'needs_improvement';
          })(),
        },
        memory: {
          used: `${(parseInt(memoryInfo.used_memory || 0) / 1024 / 1024).toFixed(2)} MB`,
          peak: `${(parseInt(memoryInfo.used_memory_peak || 0) / 1024 / 1024).toFixed(2)} MB`,
          fragmentation: memoryInfo.mem_fragmentation_ratio || 'unknown',
        },
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Redis status error:', error);
    return res.status(503).json({
      success: false,
      status: 'error',
      message: 'Failed to get Redis status',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * @swagger
 * /api/redis/cache-hit-ratio:
 *   get:
 *     summary: Get cache hit ratio
 *     description: Returns cache hit ratio and performance metrics
 *     tags: [Redis]
 *     responses:
 *       200:
 *         description: Cache hit ratio retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     cacheHitRatio:
 *                       type: object
 *                       properties:
 *                         percentage:
 *                           type: number
 *                           example: 75.5
 *                         status:
 *                           type: string
 *                           example: "excellent"
 *                         targetMet:
 *                           type: boolean
 *                           example: true
 *                     metrics:
 *                       type: object
 *                     performance:
 *                       type: object
 *       503:
 *         description: Redis is not available
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 status:
 *                   type: string
 *                   example: "disconnected"
 */
/**
 * Cache Hit Ratio Endpoint
 * GET /api/redis/cache-hit-ratio
 *
 * Returns cache hit ratio and performance metrics
 */
router.get('/cache-hit-ratio', async (req, res) => {
  try {
    const redisClient = getRedisClient();
    const available = isRedisAvailable();

    if (!redisClient) {
      return res.status(503).json({
        success: false,
        status: 'not_initialized',
        message: 'Redis client not initialized',
        timestamp: new Date().toISOString(),
      });
    }

    if (!available) {
      return res.status(503).json({
        success: false,
        status: 'disconnected',
        message: 'Redis is not connected',
        timestamp: new Date().toISOString(),
      });
    }

    // Get stats
    const stats = await redisClient.info('stats');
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

    const statsInfo = parseInfo(stats);
    const hits = parseInt(statsInfo.keyspace_hits || '0', 10);
    const misses = parseInt(statsInfo.keyspace_misses || '0', 10);
    const total = hits + misses;
    const hitRatio = total > 0 ? parseFloat(((hits / total) * 100).toFixed(2)) : 0;
    const missRatio = total > 0 ? parseFloat(((misses / total) * 100).toFixed(2)) : 0;

    // Determine status
    let status = 'unknown';
    let targetMet = false;
    if (total > 0) {
      if (hitRatio >= 70) {
        status = 'excellent';
        targetMet = true;
      } else if (hitRatio >= 50) {
        status = 'good';
        targetMet = false;
      } else {
        status = 'needs_improvement';
        targetMet = false;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        cacheHitRatio: {
          percentage: hitRatio,
          status,
          targetMet,
          target: 70,
          description:
            hitRatio >= 70
              ? '✅ Target achieved! >70% of requests served from cache'
              : `⚠️ Below target. ${(70 - hitRatio).toFixed(2)}% away from 70% target`,
        },
        metrics: {
          hits,
          misses,
          total,
          hitRatio: `${hitRatio}%`,
          missRatio: `${missRatio}%`,
        },
        performance: {
          databaseLoadReduction: `${hitRatio.toFixed(1)}%`,
          estimatedSpeedImprovement: total > 0 && hits > 0 ? '5-100x faster' : 'N/A',
          description:
            hitRatio >= 70
              ? `With ${hitRatio}% hit ratio, approximately ${hitRatio.toFixed(0)}% of requests are served instantly (<1ms) instead of querying the database (500-2000ms)`
              : 'Improve hit ratio by caching more frequently accessed endpoints and optimizing TTLs',
        },
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Cache hit ratio error:', error);
    return res.status(503).json({
      success: false,
      status: 'error',
      message: 'Failed to get cache hit ratio',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
