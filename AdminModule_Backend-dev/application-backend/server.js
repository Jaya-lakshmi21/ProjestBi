import { PrismaClient } from '@prisma/client';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import cronHandler, { initializeCronJobs } from './cron/jobs.js';
import createApiRoutes from './routes/apiRoutes.js';
import notifications from './routes/notifications.js';
import subAppAuthRoutes from './routes/subAppAuth.js';
import { initializeSocketServer } from './sockets/index.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4826;

const prisma = new PrismaClient();

/**
 * Middleware to add location-based filtering for non-admin users
 * This middleware adds req.locationFilter with meter IDs that the user can access
 * Admin users get access to all meters, regular users get only their consumer's meters
 */
const addLocationFilter = async (req, res, next) => {
  try {
    // Get user details from cookie
    const userDetailsCookie = req.cookies?.userDetails;

    if (!userDetailsCookie) {
      // If no user details, allow all access (for public endpoints)
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    const userDetails = JSON.parse(userDetailsCookie);
    const { username, role, roles, accessLevel } = userDetails;

    // Check if user is admin
    const isAdmin =
      role === 'admin' ||
      role === 'ADMIN' ||
      accessLevel === 'ADMIN' ||
      accessLevel === 'SUPER_ADMIN' ||
      (roles && Array.isArray(roles) && roles.includes('ADMIN')) ||
      (roles && Array.isArray(roles) && roles.includes('admin'));

    if (isAdmin) {
      // Admin users can access all data
      req.locationFilter = {
        isAdmin: true,
      };
      return next();
    }

    // For non-admin users, get their consumer's meters

    // Step 1: Find consumer by username (UID)
    const consumer = await prisma.consumers.findUnique({
      where: { uid: username },
      select: {
        id: true,
        locationId: true,
        consumerNumber: true,
      },
    });

    if (!consumer) {
      // No consumer found, restrict access
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    // Step 2: Get all meters for this location
    const meters = await prisma.meters.findMany({
      where: {
        locationId: consumer.locationId,
        isInUse: true,
        status: 'ACTIVE',
      },
      select: {
        id: true,
      },
    });

    if (meters.length === 0) {
      // No meters found for this location
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    // Step 3: Create filter values
    const meterIds = meters.map(m => m.id);

    // Ensure meterIds is not empty
    if (!meterIds || meterIds.length === 0) {
      req.locationFilter = {
        meterIds: [],
        locationId: consumer.locationId,
        consumerId: consumer.id,
        isAdmin: false,
      };
      return next();
    }

    req.locationFilter = {
      meterIds,
      locationId: consumer.locationId,
      consumerId: consumer.id,
      isAdmin: false,
    };

    next();
  } catch (error) {
    // On error, restrict access
    req.locationFilter = {
      meterIds: [],
      isAdmin: false,
    };
    next();
  }
};

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const allowedOrigins = [
      'http://localhost:1700',
      'http://localhost:1701',
      'https://www.test35.bestinfra.app',
    ];

    if (allowedOrigins.indexOf(origin) !== -1 || process.env.CORS_ORIGIN === '*') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

app.use(cors(corsOptions));
app.use(cookieParser()); // Add cookie parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging removed in production; add minimal logging if needed.

app.use('/api', createApiRoutes(addLocationFilter));

// Notification routes
app.use('/api/notifications', notifications);

// Sub-app authentication routes
app.use('/api/sub-app/auth', subAppAuthRoutes);

app.get('/api/health', (req, res) =>
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Application Backend API is running',
  })
);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    error: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

async function startServer() {
  try {
    await prisma.$connect();

    await initializeCronJobs();

    // Initialize socket server for real-time notifications
    const socketPort = parseInt(PORT) + 1;
    initializeSocketServer(app, socketPort);

    app.listen(PORT, () => {});
  } catch (error) {
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  try {
    // Shutdown cron jobs gracefully
    if (typeof cronHandler !== 'undefined' && cronHandler.shutdown) {
      await cronHandler.shutdown();
    }

    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    process.exit(1);
  }
});

process.on('SIGTERM', async () => {
  try {
    // Shutdown cron jobs gracefully
    if (typeof cronHandler !== 'undefined' && cronHandler.shutdown) {
      await cronHandler.shutdown();
    }

    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    process.exit(1);
  }
});

startServer();
