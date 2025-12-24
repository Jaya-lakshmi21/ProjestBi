import express from 'express';
import {
  getMainWidgets,
  getMainGraphAnalytics,
  getLatestTamperEvents,
  getMonthlyConsumption,
  getTariffStructure,
  getTariffSlabRate,
  getWidgetData,
  getGraphAnalyticskVAh,
  getHighUsageConsumers,
} from '../controllers/dashboardController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/dashboard:
 *   get:
 *     summary: Get main dashboard widgets
 *     description: Retrieve main dashboard widgets and overview data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Dashboard widgets retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, getMainWidgets);
/**
 * @swagger
 * /api/dashboard/widget-data:
 *   get:
 *     summary: Get widget data
 *     description: Retrieve detailed widget data for dashboard. Requires data type, startDate, and endDate parameters.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: data
 *         required: true
 *         schema:
 *           type: string
 *           enum: [all-consumers, high-usage, electricity-usage, electricity-usage-daily, electricity-usage-monthly, chart-daily-consumption, chart-monthly-consumption, communicating, non-communicating]
 *         description: Type of widget data to retrieve
 *       - in: query
 *         name: startDate
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (DD-MM-YYYY or YYYY-MM-DD format)
 *       - in: query
 *         name: endDate
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (DD-MM-YYYY or YYYY-MM-DD format)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           minimum: 1
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Widget data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       400:
 *         description: Bad request - Missing required parameters or invalid data type
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/widget-data', authenticateToken, getWidgetData);
/**
 * @swagger
 * /api/dashboard/graph-analytics:
 *   get:
 *     summary: Get main graph analytics
 *     description: Retrieve main graph analytics data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Graph analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/graph-analytics', authenticateToken, getMainGraphAnalytics);
/**
 * @swagger
 * /api/dashboard/monthly-consumption:
 *   get:
 *     summary: Get monthly consumption data
 *     description: Retrieve monthly consumption analytics. Requires startMonth and year parameters.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: startMonth
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *         description: Start month (1-12)
 *       - in: query
 *         name: endMonth
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *         description: End month (1-12, optional, must be >= startMonth)
 *       - in: query
 *         name: year
 *         required: true
 *         schema:
 *           type: integer
 *         description: Year (e.g., 2024)
 *     responses:
 *       200:
 *         description: Monthly consumption data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       400:
 *         description: Bad request - Missing required parameters or invalid month range
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/monthly-consumption', authenticateToken, getMonthlyConsumption);
/**
 * @swagger
 * /api/dashboard/latest-tamper-events:
 *   get:
 *     summary: Get latest tamper events
 *     description: Retrieve the latest tamper detection events
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Tamper events retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/latest-tamper-events', authenticateToken, getLatestTamperEvents);
/**
 * @swagger
 * /api/dashboard/consumer/{consumerId}/analytics:
 *   get:
 *     summary: Get consumer analytics
 *     description: Retrieve analytics data for a specific consumer
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: consumerId
 *         required: true
 *         schema:
 *           type: string
 *         description: Consumer ID
 *     responses:
 *       200:
 *         description: Consumer analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
// Individual consumer analytics (reuses the same controller)
router.get('/consumer/:consumerId/analytics', authenticateToken, getGraphAnalyticskVAh);
/**
 * @swagger
 * /api/dashboard/tariff:
 *   get:
 *     summary: Get tariff structure
 *     description: Retrieve tariff structure information. Can filter by type and category.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Filter by tariff type (optional)
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by tariff category (optional)
 *     responses:
 *       200:
 *         description: Tariff structure retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 */
// Tariff routes
router.get('/tariff', authenticateToken, getTariffStructure);
/**
 * @swagger
 * /api/dashboard/tariff/slab-rate:
 *   get:
 *     summary: Get tariff slab rates
 *     description: Retrieve tariff slab rate information
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Tariff slab rates retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/tariff/slab-rate', authenticateToken, getTariffSlabRate);
/**
 * @swagger
 * /api/dashboard/high-usage-consumers:
 *   get:
 *     summary: Get high usage consumers
 *     description: Returns high usage consumers (consumers with consumption above average) with pagination. Defaults to today's date if no endDate is provided.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           minimum: 1
 *           maximum: 100
 *         description: Items per page
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for consumption analysis (optional)
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for consumption analysis (defaults to today if not provided)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term to filter consumers by consumer number, name, UID, meter serial number, or location (case-insensitive)
 *     responses:
 *       200:
 *         description: High usage consumers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 traceId:
 *                   type: string
 *                 message:
 *                   type: string
 *                   example: High usage consumers retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       Sl.No:
 *                         type: integer
 *                       Consumer Number:
 *                         type: string
 *                       UID:
 *                         type: string
 *                       Consumer Name:
 *                         type: string
 *                       Meter SI No:
 *                         type: string
 *                       Location:
 *                         type: string
 *                       Consumption (kVAh_I):
 *                         type: string
 *                         description: Consumption value based on consumption_source
 *                 meta:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         currentPage:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                         totalCount:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         hasNextPage:
 *                           type: boolean
 *                         hasPrevPage:
 *                           type: boolean
 *                     date:
 *                       type: string
 *                       format: date
 *                       description: Date for which consumption was calculated
 *       400:
 *         description: Bad request - Invalid parameters
 *       500:
 *         description: Internal server error
 */
router.get('/high-usage-consumers', authenticateToken, getHighUsageConsumers);

export default router;
