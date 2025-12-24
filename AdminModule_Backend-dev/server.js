import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import errorHandler from './middleware/errorHandler.js';
import logger from './utils/logger.js';
import UserDB from './models/UserDB.js';
import appRoutes from './routes/app.js';
import authRoutes from './routes/auth.js';
import emailRoutes from './routes/email.js';
import frontendLogs from './routes/frontendLogs.js';
import { projects, checkProject, getUptimeStats } from './monitoringService.js';

// Load environment variables FIRST
// Use override: true to ensure .env file values override system environment variables
dotenv.config({ override: true });

// Swagger - import after dotenv loads to ensure PORT is read correctly
import swaggerUi from 'swagger-ui-express';
import { getSwaggerSpec } from './config/swagger.js';

// Generate swagger spec after dotenv has loaded
const swaggerSpec = getSwaggerSpec();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
console.log("PORT", PORT);

// Status monitoring - store latest status in memory
const latestStatus = {};

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Swagger API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Admin Module Backend API Documentation',
}));

// Swagger JSON endpoint
app.get('/api-docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Frontend logs endpoint (should be early to avoid rate limiting issues)
app.use('/api', frontendLogs);

// Authentication routes
app.use('/api/auth', authRoutes);

// App management routes
app.use('/api/apps', appRoutes);
app.use('/api', emailRoutes);
app.use('/email', emailRoutes);

/**
 * @swagger
 * /health:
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
 *                   example: OK
 *                 message:
 *                   type: string
 *                   example: App creation server is running
 */
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'App creation server is running' });
});

/**
 * @swagger
 * /status:
 *   get:
 *     summary: Get status of all monitored projects
 *     description: Returns the health status, uptime statistics for all projects
 *     tags: [Status]
 *     responses:
 *       200:
 *         description: Status information for all projects
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 serverTime:
 *                   type: string
 *                   format: date-time
 *                 projects:
 *                   type: array
 *                   items:
 *                     type: object
 */
app.get('/status', async (req, res) => {
  try {
    const out = [];
    for (const p of projects) {
      const cur = latestStatus[p.id] || {};
      const last24 = await getUptimeStats(p.id, "24h");
      const today = await getUptimeStats(p.id, "today");
      const year = await getUptimeStats(p.id, "year");

      out.push({
        ...cur,
        uptime: { last24h: last24, today, year }
      });
    }
    res.json({ serverTime: new Date(), projects: out });
  } catch (error) {
    logger.logError(error, { endpoint: '/status' });
    res.status(500).json({ error: 'Failed to fetch status' });
  }
});

// 404 Handler - must be before error handler
app.use((req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// Error Handler Middleware - must be last
app.use(errorHandler);

// Status monitoring - run checks periodically
async function runStatusChecks() {
  try {
    for (const p of projects) {
      latestStatus[p.id] = await checkProject(p);
      logger.logInfo(`[STATUS CHECK] ${p.name}: ${latestStatus[p.id].overallStatus}`);
    }
  } catch (error) {
    logger.logError(error, { context: 'status checks' });
  }
}

// Run initial check and then every 60 seconds
runStatusChecks();
setInterval(runStatusChecks, 60000);

// ===========================================
// PROCESS-LEVEL ERROR HANDLERS
// ===========================================
// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.logError(error, { type: 'uncaughtException' });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.logError(
    new Error(`Unhandled Rejection: ${reason}`), 
    { 
      type: 'unhandledRejection',
      promise: String(promise)
    }
  );
});

app.listen(PORT, async () => {
  logger.logInfo(`AdminModule server running on port ${PORT}`);

  // Check database connection
  const isDbConnected = await UserDB.checkConnection();
  if (isDbConnected) {
    logger.logInfo('PostgreSQL database ready');
  } else {
    logger.logWarning('Database connection failed. Please check your DATABASE_URL environment variable.');
  }
  
  logger.logInfo(`Status monitoring enabled for ${projects.length} project(s)`);
  logger.logInfo(`Access status at: http://localhost:${PORT}/status`);
});
