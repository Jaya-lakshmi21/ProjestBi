import { Server } from 'socket.io';
import { createServer } from 'http';
import jwt from 'jsonwebtoken';

let io = null;
let server = null;
let connectedSockets = new Map();

/**
 * Initialize socket server
 * @param {Object} httpServer - HTTP server instance (from Express app.listen)
 * @param {Object} app - Express app instance (optional, for backward compatibility)
 */
export function initializeSocketServer(httpServer, app = null) {
  try {
    // If httpServer is actually an Express app (backward compatibility), create server from it
    if (!httpServer || typeof httpServer.listen !== 'function') {
      if (app) {
        server = createServer(app);
      } else {
        throw new Error('Either httpServer or app must be provided');
      }
    } else {
      // Use the provided HTTP server
      server = httpServer;
    }

    io = new Server(server, {
      cors: {
        origin: process.env.CORS_ORIGIN || '*',
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });

    // Socket authentication middleware (optional for config subscriptions)
    io.use((socket, next) => {
      try {
        const token =
          socket.handshake.auth.token ||
          socket.handshake.headers.authorization?.replace('Bearer ', '');

        // Allow connection without token (for public subscriptions like config)
        // Application logic should verify access per-room
        if (!token) {
          socket.userId = null;
          socket.username = 'anonymous';
          socket.role = null;
          return next();
        }

        // Verify token if provided
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        socket.userId = decoded.userId;
        socket.username = decoded.username;
        socket.role = decoded.role;

        next();
      } catch (error) {
        // Allow unauthenticated connections (for public subscriptions)
        socket.userId = null;
        socket.username = 'anonymous';
        socket.role = null;
        next();
      }
    });

    // Handle socket connections
    io.on('connection', socket => {
      console.log(`🔌 Socket connected: ${socket.id} for user: ${socket.username}`);

      // Store socket reference (only if authenticated)
      if (socket.userId) {
        connectedSockets.set(socket.userId, socket);
      }

      // Join user-specific room (only if authenticated)
      if (socket.userId) {
        socket.join(`user_${socket.userId}`);
      }

      // Join role-based room (only if authenticated)
      if (socket.role) {
        socket.join(`role_${socket.role}`);
      }

      // Handle tenant-based config subscriptions (works for all connections)
      const tenantId = socket.handshake.query?.tenantId;
      if (tenantId) {
        socket.join(`tenant_config_${tenantId}`);
        console.log(`👥 [CONFIG] Socket ${socket.id} subscribed to tenant: ${tenantId}`);
      }

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log(`🔌 Socket disconnected: ${socket.id}`);
        if (socket.userId) {
          connectedSockets.delete(socket.userId);
        }
      });
    });

    // Note: Server listening is handled by Express app.listen()
    // Socket.IO is now attached to the same HTTP server
    console.log(`📡 Socket.IO initialized and attached to HTTP server`);

    return { io, server };
  } catch (error) {
    console.error('❌ Failed to initialize socket server:', error);
    throw error;
  }
}

/**
 * Get socket.io instance
 */
export function getIO() {
  if (!io) {
    throw new Error('Socket server not initialized. Call initializeSocketServer first.');
  }
  return io;
}

/**
 * Get HTTP server instance
 */
export function getServer() {
  if (!server) {
    throw new Error('Socket server not initialized. Call initializeSocketServer first.');
  }
  return server;
}

/**
 * Emit event to all connected clients
 * @param {string} event - Event name
 * @param {any} data - Data to emit
 */
export function emitToAll(event, data) {
  if (io) {
    io.emit(event, data);
    console.log(`📢 [SOCKET] Emitted ${event} to all clients`);
  }
}

/**
 * Emit event to specific room
 * @param {string} room - Room name
 * @param {string} event - Event name
 * @param {any} data - Data to emit
 */
export function emitToRoom(room, event, data) {
  if (io) {
    io.to(room).emit(event, data);
    console.log(`📢 [SOCKET] Emitted ${event} to room: ${room}`);
  }
}

/**
 * Broadcast config update to specific tenant
 * @param {string} tenantId - Tenant ID
 * @param {any} configData - Config data to broadcast
 * @param {string} eventType - Event type (created, updated, deleted, rolled_back)
 */
export function broadcastConfigUpdate(tenantId, configData, eventType = 'updated') {
  if (io) {
    const message = {
      tenantId,
      event: 'config_update',
      data: configData,
      timestamp: Date.now(),
    };

    io.to(`tenant_config_${tenantId}`).emit('config_update', message);
    console.log(`📢 [CONFIG] Broadcasted ${eventType} to tenant: ${tenantId}`);
  }
}

/**
 * Join socket to room
 * @param {Object} socket - Socket instance
 * @param {string} room - Room name
 */
export function joinRoom(socket, room) {
  if (socket && socket.join) {
    socket.join(room);
    console.log(`👥 [SOCKET] Socket ${socket.id} joined room: ${room}`);
  }
}

/**
 * Leave socket from room
 * @param {Object} socket - Socket instance
 * @param {string} room - Room name
 */
export function leaveRoom(socket, room) {
  if (socket && socket.leave) {
    socket.leave(room);
    console.log(`👥 [SOCKET] Socket ${socket.id} left room: ${room}`);
  }
}

/**
 * Get all connected sockets
 */
export function getConnectedSockets() {
  return connectedSockets;
}

/**
 * Get socket count
 */
export function getSocketCount() {
  return connectedSockets.size;
}

export default {
  initializeSocketServer,
  getIO,
  getServer,
  emitToAll,
  emitToRoom,
  broadcastConfigUpdate,
  joinRoom,
  leaveRoom,
  getConnectedSockets,
  getSocketCount,
};
