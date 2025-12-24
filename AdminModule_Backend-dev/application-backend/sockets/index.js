import { createServer } from 'http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

let io = null;
let server = null;
let connectedSockets = new Map();

/**
 * Initialize socket server
 * @param {Object} app - Express app instance
 * @param {number} port - Port for socket server
 */
export function initializeSocketServer(app, port = 3001) {
  try {
    server = createServer(app);
    io = new Server(server, {
      cors: {
        origin: process.env.CORS_ORIGIN || '*',
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });

    // Socket authentication middleware
    io.use((socket, next) => {
      try {
        const token =
          socket.handshake.auth.token ||
          socket.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
          return next(new Error('Authentication token required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        socket.userId = decoded.userId;
        socket.username = decoded.username;
        socket.role = decoded.role;

        next();
      } catch (error) {
        next(new Error('Invalid authentication token'));
      }
    });

    // Handle socket connections
    io.on('connection', socket => {
      console.log(`🔌 Socket connected: ${socket.id} for user: ${socket.username}`);

      // Store socket reference
      connectedSockets.set(socket.userId, socket);

      // Join user-specific room
      socket.join(`user_${socket.userId}`);

      // Join role-based room
      if (socket.role) {
        socket.join(`role_${socket.role}`);
      }

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log(`🔌 Socket disconnected: ${socket.id}`);
        connectedSockets.delete(socket.userId);
      });
    });

    // Start socket server
    server.listen(port, () => {
      console.log(`📡 Socket server running on port ${port}`);
    });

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

// Enhanced utility exports
export const socketUtils = {
  initializeSocketServer,
  getIO,
  getServer,
  emitToAll,
  emitToRoom,
  joinRoom,
  leaveRoom,
  getConnectedSockets,
  getSocketCount,
};

// Legacy default export for backward compatibility
export default socketUtils;
