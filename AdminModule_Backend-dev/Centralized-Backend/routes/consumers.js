import express from 'express';
import {
  getAllConsumers,
  getConsumerByNumber,
  getConsumerByMeterNumber,
  getPowerWidgets,
  getConsumerHistory,
  addConsumer,
  getMeterStatus,
  getOccupancyConfirmation,
  getOccupancyUsageSummary,
  getOccupancyPayment,
  getOccupancyFreezeStatus,
  createOccupancyOrder,
  verifyOccupancyPayment,
  getConsumersByDate,
  exportConsumersToExcel,
} from '../controllers/consumerController.js';
import { validateConsumerData, addConsumerSchema } from '../validations/consumerValidation.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/consumers/kvah:
 *   get:
 *     summary: Get all consumers (KVAh mode)
 *     description: Retrieve all consumers with KVAh data forced
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Consumers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/kvah', authenticateToken, (req, res) => {
  getAllConsumers(req, res, { forceKVAhI: true });
});

/**
 * @swagger
 * /api/consumers:
 *   get:
 *     summary: Get all consumers
 *     description: Retrieve a list of all consumers with optional filtering and pagination
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term to filter consumers
 *     responses:
 *       200:
 *         description: List of consumers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, getAllConsumers);
/**
 * @swagger
 * /api/consumers/export:
 *   get:
 *     summary: Export consumers to Excel
 *     description: Export consumer data to Excel file
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Excel file downloaded
 *         content:
 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
 *             schema:
 *               type: string
 *               format: binary
 */
router.get('/export', authenticateToken, exportConsumersToExcel);
/**
 * @swagger
 * /api/consumers/widgets:
 *   get:
 *     summary: Get power widgets
 *     description: Retrieve power consumption widgets data
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Widgets data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/widgets', authenticateToken, getPowerWidgets);
/**
 * @swagger
 * /api/consumers/by-date:
 *   get:
 *     summary: Get consumers by date
 *     description: Retrieve consumers filtered by date range
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (YYYY-MM-DD)
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (YYYY-MM-DD)
 *     responses:
 *       200:
 *         description: Consumers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/by-date', authenticateToken, getConsumersByDate);
/**
 * @swagger
 * /api/consumers/meter-status:
 *   get:
 *     summary: Get meter status
 *     description: Retrieve meter status information
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Meter status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/meter-status', authenticateToken, getMeterStatus);
/**
 * @swagger
 * /api/consumers/meter/{meterNumber}:
 *   get:
 *     summary: Get consumer by meter number
 *     description: Retrieve consumer information by meter number
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: meterNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: Meter number
 *     responses:
 *       200:
 *         description: Consumer retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Consumer not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/meter/:meterNumber', authenticateToken, getConsumerByMeterNumber);
/**
 * @swagger
 * /api/consumers/history/{consumerNumber}:
 *   get:
 *     summary: Get consumer history
 *     description: Retrieve consumption history for a specific consumer
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: consumerNumber
 *         required: true
 *         schema:
 *           type: string
 *         description: Consumer number
 *     responses:
 *       200:
 *         description: Consumer history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/history/:consumerNumber', authenticateToken, getConsumerHistory);
/**
 * @swagger
 * /api/consumers/{identifier}:
 *   get:
 *     summary: Get consumer by identifier
 *     description: Retrieve consumer by consumer number or identifier
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: identifier
 *         required: true
 *         schema:
 *           type: string
 *         description: Consumer number or identifier
 *     responses:
 *       200:
 *         description: Consumer retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Consumer not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/:identifier', authenticateToken, getConsumerByNumber);

/**
 * @swagger
 * /api/consumers:
 *   post:
 *     summary: Create a new consumer
 *     description: Create a new consumer. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - consumerNumber
 *               - name
 *               - meterNumber
 *             properties:
 *               consumerNumber:
 *                 type: string
 *                 example: "CONS-2024-001"
 *               name:
 *                 type: string
 *                 example: "John Doe"
 *               meterNumber:
 *                 type: string
 *                 example: "MTR-12345"
 *               phone:
 *                 type: string
 *                 example: "+1234567890"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "john.doe@example.com"
 *     responses:
 *       201:
 *         description: Consumer created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       400:
 *         description: Bad request - Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *       403:
 *         description: Forbidden - Insufficient permissions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
// Role-based: Only ADMIN or SUPER_ADMIN can create consumers
router.post(
  '/',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  validateConsumerData(addConsumerSchema),
  addConsumer
);
/**
 * @swagger
 * /api/consumers/occupancy/confirmation:
 *   get:
 *     summary: Get occupancy confirmation
 *     description: Retrieve occupancy confirmation data
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Occupancy confirmation retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/occupancy/confirmation', authenticateToken, getOccupancyConfirmation);
/**
 * @swagger
 * /api/consumers/occupancy/usage-summary:
 *   get:
 *     summary: Get occupancy usage summary
 *     description: Retrieve occupancy usage summary data
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Usage summary retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/occupancy/usage-summary', authenticateToken, getOccupancyUsageSummary);
/**
 * @swagger
 * /api/consumers/occupancy/payment:
 *   get:
 *     summary: Get occupancy payment information
 *     description: Retrieve occupancy payment details
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Payment information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/occupancy/payment', authenticateToken, getOccupancyPayment);
/**
 * @swagger
 * /api/consumers/occupancy/freeze-status:
 *   get:
 *     summary: Get occupancy freeze status
 *     description: Retrieve occupancy freeze status information
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Freeze status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/occupancy/freeze-status', authenticateToken, getOccupancyFreezeStatus);
/**
 * @swagger
 * /api/consumers/occupancy/create-order:
 *   post:
 *     summary: Create occupancy order
 *     description: Create a new occupancy order for payment
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               consumerId:
 *                 type: string
 *                 example: "consumer-123"
 *               amount:
 *                 type: number
 *                 example: 1000.00
 *     responses:
 *       200:
 *         description: Order created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post('/occupancy/create-order', authenticateToken, createOccupancyOrder);
/**
 * @swagger
 * /api/consumers/occupancy/verify-payment:
 *   post:
 *     summary: Verify occupancy payment
 *     description: Verify payment for occupancy order
 *     tags: [Consumers]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               orderId:
 *                 type: string
 *                 example: "order-123"
 *               paymentId:
 *                 type: string
 *                 example: "payment-123"
 *     responses:
 *       200:
 *         description: Payment verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post('/occupancy/verify-payment', authenticateToken, verifyOccupancyPayment);

export default router;
