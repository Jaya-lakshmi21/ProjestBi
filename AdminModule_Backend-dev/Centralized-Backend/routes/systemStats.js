import express from 'express';
import { getSystemStats } from '../controllers/systemStatsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/system-stats:
 *   get:
 *     summary: Get system statistics
 *     description: Retrieve comprehensive system statistics including meters, server details, and performance metrics
 *     tags: [System]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: System statistics retrieved successfully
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
 *                     meters:
 *                       type: object
 *                       properties:
 *                         total_meters:
 *                           type: integer
 *                           example: 1273
 *                           description: Total number of active meters
 *                         non_communicating:
 *                           type: integer
 *                           example: 19
 *                           description: Number of meters not communicating today
 *                         meter_health_score:
 *                           type: number
 *                           format: float
 *                           example: 98.51
 *                           description: Percentage of communicating meters (0-100)
 *                         meter_health_status_text:
 *                           type: string
 *                           example: "Excellent"
 *                           description: Health status - "Excellent", "Good", "Poor", or "Critical"
 *                     server_details:
 *                       type: object
 *                       properties:
 *                         total_uptime_hours:
 *                           type: number
 *                           format: float
 *                           example: 24.5
 *                           description: Server uptime in hours since last restart
 *                         total_downtime_hours:
 *                           type: number
 *                           format: float
 *                           example: 0
 *                           description: Total downtime hours (currently not tracked)
 *                         error_logs:
 *                           type: integer
 *                           example: 5
 *                           description: Number of error log entries
 *                         warnings:
 *                           type: integer
 *                           example: 12
 *                           description: Number of warning log entries
 *                     performance:
 *                       type: object
 *                       properties:
 *                         loading_time_sec:
 *                           type: number
 *                           format: float
 *                           example: 1.95
 *                           description: Time taken to gather all statistics (in seconds)
 *                         database_size_gb:
 *                           type: number
 *                           format: float
 *                           example: 3.45
 *                           description: Database size in gigabytes
 *                         total_requests:
 *                           type: integer
 *                           example: 48756
 *                           description: Total number of API requests since server start
 *                         external_api_count:
 *                           type: integer
 *                           example: 3
 *                           description: Total number of external API calls made
 *                 message:
 *                   type: string
 *                   example: "System statistics retrieved successfully"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/', authenticateToken, getSystemStats);

export default router;

