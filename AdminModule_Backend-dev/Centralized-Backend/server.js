// ===========================================
// IMPORTS (Grouped by category)
// ===========================================
// Core
import dotenv from 'dotenv';
import express from 'express';
import { createServer } from 'http';

// Security
import cookieParser from 'cookie-parser';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

// Database & Config
import prisma from './config/prisma.js';
import { initRedis, closeRedis } from './config/redis.js';

// Middleware
import { addLocationFilter } from './middleware/locationFilter.js';
import { tenantContext } from './middleware/tenantContext.js';
import { populateUserFromCookies } from './utils/cookieUtils.js';
import { appLogger } from './utils/logger.js';
import { tenantAwareRequestLogger, errorLogger } from './middleware/logging.js';
import { auditCriticalEvents } from './middleware/audit.js';

// Routes
import createApiRoutes from './routes/apiRoutes.js';
import configRoutes from './routes/configRoutes.js';
import notifications from './routes/notifications.js';
import redisRoutes from './routes/redis.js';
import auditLogs from './routes/auditLogs.js';
import subAppAuthRoutes from './routes/subAppAuth.js';
import tenants from './routes/tenants.js';
import assets from './routes/assets.js';

// Services
import cronHandler, { initializeCronJobs } from './cron/jobs.js';
import { initConfigEventSubscriber } from './services/configPubSub.js';
import { initializeSocketServer } from './sockets/index.js';

// Swagger
import swaggerUi from 'swagger-ui-express';
import swaggerSpec, { generateSwaggerSpec } from './config/swagger.js';

// ===========================================
// CONFIGURATION
// ===========================================
dotenv.config();

const app = express();
const PORT = process.env.PORT || 4826;

// ===========================================
// MIDDLEWARE SETUP (Order matters!)
// ===========================================

// 1. Trust proxy (MUST be first for correct IP addresses behind load balancers/reverse proxies)
const trustProxy = process.env.TRUST_PROXY || '1';
if (trustProxy === 'true' || trustProxy === '1' || parseInt(trustProxy, 10) > 0) {
  app.set('trust proxy', trustProxy === 'true' ? true : parseInt(trustProxy, 10) || 1);
}

// 2. Security headers (Helmet)
const isProduction = process.env.NODE_ENV === 'production';
const isDevelopment = !isProduction;

// Helmet security headers configuration
app.use(
  helmet({
    contentSecurityPolicy: isProduction
      ? undefined
      : {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", 'data:'],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
          },
        },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // HSTS should only be enabled in production with HTTPS
    // Note: preload commits your domain to HTTPS forever - only enable if certain
    hsts: isProduction
      ? {
          maxAge: 31536000, // 1 year
          includeSubDomains: true,
          preload: process.env.HSTS_PRELOAD === 'true', // Optional: set explicitly
        }
      : false, // Disable HSTS in development
    frameguard: { action: 'deny' },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: { policy: 'no-referrer-when-downgrade' },
  })
);

// CORS configuration - optimized with caching and pre-compiled patterns
const parseAllowedOrigins = () => {
  const envOrigins = process.env.CORS_ORIGINS;
  if (envOrigins) {
    return envOrigins
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean);
  }

  // Default allowed origins
  const defaults = [
    'http://localhost:1700',
    'http://localhost:1701',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:1326', // Centralized Backend itself (for Swagger UI)
    'http://localhost:5173', // Vite dev server default
    'https://bestinfra.app',
  ];

  return isProduction ? defaults : [...defaults, 'http://localhost:*', 'http://127.0.0.1:*'];
};

// Cache allowed origins and pre-compile regex patterns for performance
let exactOrigins = null;
let wildcardPatterns = null;
let isCorsCacheBuilt = false;

const buildCorsCache = () => {
  if (isCorsCacheBuilt) return; // Already cached

  const origins = parseAllowedOrigins();
  exactOrigins = new Set();
  wildcardPatterns = [];

  origins.forEach(origin => {
    if (origin.includes('*')) {
      // Pre-compile regex patterns for better performance
      // Escape all regex special characters, then convert * to .*
      try {
        // Properly escape regex special characters (order matters for character class)
        const escaped = origin.replace(/[[\]\\^$.|?*+(){}]/g, '\\$&');
        const pattern = `^${escaped.replace(/\\\*/g, '.*')}$`;
        wildcardPatterns.push({
          pattern: origin,
          regex: new RegExp(pattern),
        });
      } catch (error) {
        console.warn(`⚠️  Invalid CORS wildcard pattern: ${origin}`, error);
      }
    } else {
      // Validate origin format (basic URL check)
      try {
        new URL(origin); // Throws if invalid URL
        exactOrigins.add(origin);
      } catch (error) {
        console.warn(`⚠️  Invalid CORS origin format: ${origin}`, error);
      }
    }
  });

  isCorsCacheBuilt = true;
};

// Build cache on startup
buildCorsCache();

// Dynamic CORS configuration to handle credentials properly
const corsOptions = {
  origin: (origin, callback) => {
    // Handle requests without origin header (e.g., Postman, Swagger UI, curl, server-to-server)
    if (!origin) {
      // In development, allow no-origin requests for testing tools
      // Note: When credentials are enabled, browsers require a specific origin (not '*')
      // But for non-browser clients (Postman, curl), this doesn't apply
      if (isDevelopment) {
        // Allow the request - non-browser tools won't send credentials anyway
        // Browsers with null origin also won't send credentials, so this is safe
        return callback(null, true);
      }
      // In production, be more restrictive - reject no-origin requests
      return callback(new Error('CORS: Origin header required in production'));
    }

    // Allow all origins if explicitly set (use with extreme caution!)
    // IMPORTANT: When credentials: true, we must return the actual origin, not '*'
    if (process.env.CORS_ORIGIN === '*') {
      if (isProduction) {
        appLogger.warn('⚠️  SECURITY WARNING: CORS_ORIGIN=* is set in production!');
        appLogger.warn('⚠️  This allows ANY origin to access your API - this is insecure!');
      }
      // Return the actual origin to support credentials: 'include'
      return callback(null, origin);
    }

    // Fast path: check exact matches first (O(1) lookup)
    if (exactOrigins.has(origin)) {
      return callback(null, origin);
    }

    // Slow path: check wildcard patterns (only if needed)
    const matchesWildcard = wildcardPatterns.some(({ regex }) => regex.test(origin));
    if (matchesWildcard) {
      return callback(null, origin);
    }

    // Origin not allowed - log for debugging
    if (isDevelopment) {
      appLogger.debug(`CORS: Origin ${origin} not in allowed list. Allowed: ${Array.from(exactOrigins).join(', ')}`);
    }
    callback(new Error(`CORS: Origin ${origin} is not allowed`));
  },
  // Credentials are enabled, but when origin is null (development tools), 
  // browsers won't send credentials anyway, so this is safe
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'x-tenant-id',
    'x-trace-id',
    'Accept',
    'Origin',
  ],
  exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Limit'],
  maxAge: 86400, // Cache preflight requests for 24 hours
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
app.use(cookieParser()); // Add cookie parser middleware
app.use(express.json({ limit: '10mb' })); // Limit JSON payload size
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // Limit URL-encoded payload size

// Rate limiting configuration - all configurable via environment variables
const RATE_LIMIT_WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10); // 1 minute default
const RATE_LIMIT_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10); // 100 requests per window
const RATE_LIMIT_AUTH_MAX = parseInt(process.env.RATE_LIMIT_AUTH_MAX || '5', 10); // 5 login attempts per window
const RATE_LIMIT_AUTH_WINDOW_MS = parseInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS || '900000', 10); // 15 minutes default
const RATE_LIMIT_HEALTH_WINDOW_MS = parseInt(
  process.env.RATE_LIMIT_HEALTH_WINDOW_MS || '60000',
  10
); // 1 minute default
const RATE_LIMIT_HEALTH_MAX = parseInt(process.env.RATE_LIMIT_HEALTH_MAX || '30', 10); // 30 health checks per window

// Standard rate limiter for general API routes
const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX_REQUESTS,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
    retryAfter: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000), // seconds
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  // Skip rate limiting for successful responses (optional optimization)
  skipSuccessfulRequests: false,
  // Store: in-memory (fast, suitable for single server)
  // For multi-server deployments, consider Redis store (requires rate-limit-redis package)
  store: undefined, // Default: in-memory store (works across single server instances)
  // Custom key generator - track by user ID if authenticated, otherwise by IP
  // Note: req.user may not be available yet if rate limiter runs before auth middleware
  // For better per-user tracking, consider using a middleware that runs after auth
  keyGenerator: req => {
    // Try to get user ID from request (populated by auth middleware or cookie utils)
    // Check multiple possible sources since middleware order may vary
    const userId = req.user?.userId || req.user?.id || req.tenant?.userId || null;

    if (userId) {
      return `user:${userId}`;
    }

    // Fallback to IP address (trust proxy should be configured for correct IPs)
    const ip =
      req.ip ||
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.headers['x-real-ip'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      'unknown';

    return `ip:${ip}`;
  },
  // Custom handler for when limit is exceeded
  handler: (req, res) => {
    const windowSeconds = Math.ceil(RATE_LIMIT_WINDOW_MS / 1000);
    const windowMinutes = windowSeconds / 60;
    res.status(429).json({
      success: false,
      message: `Rate limit exceeded: ${RATE_LIMIT_MAX_REQUESTS} requests per ${windowMinutes >= 1 ? `${windowMinutes} minute(s)` : `${windowSeconds} second(s)`}. Please try again later.`,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: windowSeconds,
      limit: RATE_LIMIT_MAX_REQUESTS,
      window: windowMinutes >= 1 ? `${windowMinutes} minute(s)` : `${windowSeconds} second(s)`,
    });
  },
});

// Strict rate limiter for authentication endpoints (login, refresh token)
const authLimiter = rateLimit({
  windowMs: RATE_LIMIT_AUTH_WINDOW_MS,
  max: RATE_LIMIT_AUTH_MAX,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
    retryAfter: Math.ceil(RATE_LIMIT_AUTH_WINDOW_MS / 1000 / 60),
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Don't skip successful requests for auth - count all attempts
  skipSuccessfulRequests: false,
  // Use IP + identifier for more granular tracking
  keyGenerator: req => {
    const identifier = req.body?.identifier || req.body?.username || req.body?.email || 'unknown';
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    return `auth:${ip}:${identifier}`;
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts from this IP. Please wait before trying again.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.ceil(RATE_LIMIT_AUTH_WINDOW_MS / 1000 / 60),
      limit: RATE_LIMIT_AUTH_MAX,
      window: `${RATE_LIMIT_AUTH_WINDOW_MS / 1000 / 60} minutes`,
    });
  },
});

// Lenient rate limiter for health checks and public endpoints
const healthCheckLimiter = rateLimit({
  windowMs: RATE_LIMIT_HEALTH_WINDOW_MS,
  max: RATE_LIMIT_HEALTH_MAX,
  message: {
    success: false,
    message: 'Too many health check requests, please try again later.',
    code: 'HEALTH_RATE_LIMIT_EXCEEDED',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    const windowSeconds = Math.ceil(RATE_LIMIT_HEALTH_WINDOW_MS / 1000);
    const windowMinutes = windowSeconds / 60;
    res.status(429).json({
      success: false,
      message: `Rate limit exceeded: ${RATE_LIMIT_HEALTH_MAX} health check requests per ${windowMinutes >= 1 ? `${windowMinutes} minute(s)` : `${windowSeconds} second(s)`}.`,
      code: 'HEALTH_RATE_LIMIT_EXCEEDED',
      retryAfter: windowSeconds,
      limit: RATE_LIMIT_HEALTH_MAX,
      window: windowMinutes >= 1 ? `${windowMinutes} minute(s)` : `${windowSeconds} second(s)`,
    });
  },
});

// ===========================================
// APPLICATION MIDDLEWARE
// ===========================================
// Tenant context (populates req.tenant)
app.use(tenantContext);

// Tenant-aware request logging
app.use(tenantAwareRequestLogger());

// Audit critical API mutations into DB (POST/PUT/PATCH/DELETE)
app.use(auditCriticalEvents());

// Swagger API Documentation (dynamic per-request)
app.use('/api-docs', swaggerUi.serve, async (req, res, next) => {
  try {
    // Generate dynamic spec based on request context
    const dynamicSpec = await generateSwaggerSpec(req);
    const swaggerUiHandler = swaggerUi.setup(dynamicSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: `${dynamicSpec.info.title} Documentation`,
    });
    swaggerUiHandler(req, res, next);
  } catch (error) {
    console.error('Error generating Swagger spec:', error);
    // Fallback to default spec
    const swaggerUiHandler = swaggerUi.setup(swaggerSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Centralized Backend API Documentation',
    });
    swaggerUiHandler(req, res, next);
  }
});

// Swagger JSON endpoint (dynamic per-request)
app.get('/api-docs.json', async (req, res) => {
  try {
    const dynamicSpec = await generateSwaggerSpec(req);
    res.setHeader('Content-Type', 'application/json');
    res.send(dynamicSpec);
  } catch (error) {
    console.error('Error generating Swagger JSON:', error);
    // Fallback to default spec
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  }
});

app.use('/api', createApiRoutes(addLocationFilter));
// Assets routes
app.use('/api/assets', assets);
// Notification routes
app.use('/api/notifications', notifications);
// Config management routes
app.use('/api/configs', configRoutes);
// Tenant registration routes
app.use('/api/tenants', tenants);

// Redis health check routes
app.use('/api/redis', redisRoutes);

// Audit logs export
app.use('/api/audit-logs', auditLogs);

// Sub-app authentication routes
app.use('/api/sub-app/auth', subAppAuthRoutes);

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the API
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 message:
 *                   type: string
 *                   example: Application Backend API is running
 */
app.get('/api/health', (req, res) =>
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Application Backend API is running',
  })
);

// Apply rate limiting to authentication routes (strict)
app.use('/api/sub-app/auth', authLimiter);

// Apply standard rate limiting to all other API routes
app.use('/api', apiLimiter);

// Main API routes (includes: dashboard, consumers, assets, dtrs, users, roles, meters, etc.)
app.use('/api', createApiRoutes(addLocationFilter));

// Additional routes (not included in createApiRoutes)
app.use('/api/configs', configRoutes);
app.use('/api/tenants', tenants);

// ===========================================
// ERROR HANDLING (Must be last)
// ===========================================
// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    error: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// Centralized error logging (must be before default error handler)
app.use(errorLogger);

// ===========================================
// SERVER INITIALIZATION
// ===========================================
async function startServer() {
  try {
    // Initialize Prisma connection
    await prisma.$connect();
    appLogger.info('Prisma database connected');

    // Initialize Redis connection
    const redisClient = await initRedis();
    if (redisClient) {
      appLogger.info('Redis connected and ready');
    } else {
      appLogger.warn('Redis not available (continuing without cache)');
    }

    // Initialize Redis Pub/Sub for config events
    const subscriberClient = await initConfigEventSubscriber();
    if (subscriberClient) {
      appLogger.info('Config event subscriber initialized');
    } else {
      appLogger.warn('Config event subscriber not available');
    }

    await initializeCronJobs();

    // Create HTTP server from Express app
    const httpServer = createServer(app);

    // Initialize socket server for real-time notifications (attach to same HTTP server)
    initializeSocketServer(httpServer);

    // Start the HTTP server (this will serve both Express and Socket.IO)
    httpServer.listen(PORT, () => {
      appLogger.info(`Server running on port ${PORT}`);
      appLogger.info(`📡 Socket.IO attached and ready`);
    });
  } catch (error) {
    appLogger.error('Server startup error', { error: error?.message, stack: error?.stack });
    process.exit(1);
  }
}

// ===========================================
// GRACEFUL SHUTDOWN
// ===========================================
process.on('SIGINT', async () => {
  try {
    // Shutdown cron jobs gracefully
    if (typeof cronHandler !== 'undefined' && cronHandler.shutdown) {
      await cronHandler.shutdown();
    }

    await prisma.$disconnect();
    await closeRedis();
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
    await closeRedis();
    process.exit(0);
  } catch (error) {
    process.exit(1);
  }
});

// ===========================================
// PROCESS-LEVEL ERROR HANDLERS
// ===========================================
// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  appLogger.logError(error, { type: 'uncaughtException' });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  appLogger.logError(
    new Error(`Unhandled Rejection: ${reason}`), 
    { 
      type: 'unhandledRejection',
      promise: String(promise)
    }
  );
});

startServer();
