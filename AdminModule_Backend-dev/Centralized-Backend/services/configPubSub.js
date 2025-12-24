import { getRedisClient, isRedisAvailable } from '../config/redis.js';
import { createClient } from 'redis';
import { v4 as uuidv4 } from 'uuid';
import { getIO } from '../sockets/index.js';

const CHANNEL = 'tenant_config_update';
let subscriberClient = null;

// ========== PUBLISHER ==========

const publishEvent = async eventData => {
  try {
    if (!isRedisAvailable()) return null;

    const event = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      tenantId: eventData.tenantId,
      configKey: eventData.configKey,
      eventType: eventData.eventType,
      version: eventData.version,
      configData: eventData.configData || null,
      metadata: {
        traceId: eventData.traceId || null,
        userId: eventData.userId || null,
        ...(eventData.eventType === 'rolled_back' && {
          rollbackDetails: eventData.rollbackDetails,
        }),
        ...(eventData.eventType === 'updated' && { previousVersion: eventData.previousVersion }),
      },
    };

    await getRedisClient().publish(CHANNEL, JSON.stringify(event));
    return { success: true };
  } catch (error) {
    console.error('Error publishing config event:', error);
    return { success: false, error: error.message };
  }
};

export const publishConfigCreated = (config, traceId) =>
  publishEvent({
    tenantId: config.tenantId,
    configKey: config.configKey,
    eventType: 'created',
    version: config.version,
    configData: {
      id: config.id,
      configValue: config.configValue,
      version: config.version,
      updatedAt: config.updatedAt,
    },
    traceId,
  });

export const publishConfigUpdated = (config, previousVersion, traceId) =>
  publishEvent({
    tenantId: config.tenantId,
    configKey: config.configKey,
    eventType: 'updated',
    version: config.version,
    previousVersion,
    configData: {
      id: config.id,
      configValue: config.configValue,
      version: config.version,
      updatedAt: config.updatedAt,
    },
    traceId,
  });

export const publishConfigDeleted = (config, traceId) =>
  publishEvent({
    tenantId: config.tenantId,
    configKey: config.configKey,
    eventType: 'deleted',
    version: config.version,
    configData: {
      id: config.id,
      configValue: config.configValue,
      version: config.version,
      updatedAt: config.updatedAt,
    },
    traceId,
  });

export const publishConfigRolledBack = (config, rollbackDetails, traceId) =>
  publishEvent({
    tenantId: config.tenantId,
    configKey: config.configKey,
    eventType: 'rolled_back',
    version: config.version,
    rollbackDetails,
    configData: {
      id: config.id,
      configValue: config.configValue,
      version: config.version,
      updatedAt: config.updatedAt,
    },
    traceId,
  });

// ========== SUBSCRIBER ==========

/**
 * Broadcast config update via WebSocket to connected clients
 * @param {Object} event - Config event data
 */
const broadcastConfigUpdateViaWebSocket = event => {
  try {
    const io = getIO();
    if (!io) {
      console.log('Socket.IO not available, skipping WebSocket broadcast');
      return;
    }

    // Prepare message for frontend
    const message = {
      tenantId: event.tenantId,
      event: 'config_update',
      data: event.configData || null,
      timestamp: event.timestamp || Date.now(),
      configKey: event.configKey,
      version: event.version,
      eventType: event.eventType,
    };

    // Broadcast to tenant-specific room
    io.to(`tenant_config_${event.tenantId}`).emit('config_update', message);
    console.log(
      `📢 [WEBSOCKET] Broadcasted config ${event.eventType} to tenant: ${event.tenantId}`
    );
  } catch (error) {
    console.error('Error broadcasting config update via WebSocket:', error);
  }
};

/**
 * Handle incoming config events from Redis pub/sub
 * @param {string} message - JSON string message from Redis
 */
const handleConfigEvent = message => {
  try {
    const event = JSON.parse(message);
    console.log(`📨 ${event.eventType.toUpperCase()}:`, {
      eventType: event.eventType,
      tenantId: event.tenantId,
      configKey: event.configKey,
      version: event.version,
    });

    // Broadcast to WebSocket clients
    broadcastConfigUpdateViaWebSocket(event);
  } catch (error) {
    console.error('Error handling config event:', error);
  }
};

export const initConfigEventSubscriber = async () => {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

    subscriberClient = createClient({
      url: redisUrl,
      socket: {
        reconnectStrategy: retries => {
          if (retries > 10) return new Error('Redis subscriber reconnection failed');
          return Math.min(retries * 100, 3000);
        },
      },
    });

    subscriberClient.on('error', err => console.error('Redis Subscriber Error:', err));
    await subscriberClient.connect();
    await subscriberClient.subscribe(CHANNEL, handleConfigEvent);
    console.log(`✅ Config Event Subscriber listening on: ${CHANNEL}`);
    return subscriberClient;
  } catch (error) {
    console.error('Failed to initialize config event subscriber:', error);
    return null;
  }
};

export const closeConfigEventSubscriber = async () => {
  try {
    if (subscriberClient) {
      await subscriberClient.unsubscribe(CHANNEL);
      await subscriberClient.quit();
      subscriberClient = null;
    }
  } catch (error) {
    console.error('Error closing config event subscriber:', error);
  }
};

export const getConfigEventSubscriber = () => subscriberClient;
