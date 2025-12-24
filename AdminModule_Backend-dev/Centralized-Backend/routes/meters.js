import express from 'express';
import {
  getAllMeters,
  getMeterById,
  createMeter,
  updateMeter,
  deleteMeter,
  getMeterStats,
  getMeterView,
  getDataLoggersList,
} from '../controllers/meterController.js';
import {
  validateMeterData,
  createMeterSchema,
  updateMeterSchema,
} from '../validations/meterValidation.js';
import { populateUserFromCookies } from '../utils/cookieUtils.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();

// Apply location-based filtering middleware to all routes
router.use(populateUserFromCookies);

/**
 * @swagger
 * /api/meters:
 *   get:
 *     summary: Get all meters
 *     description: Retrieve a list of all meters with optional filtering
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Meters retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, getAllMeters);
/**
 * @swagger
 * /api/meters/stats:
 *   get:
 *     summary: Get meter statistics
 *     description: Retrieve meter statistics and analytics
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Meter statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/stats', authenticateToken, getMeterStats);
/**
 * @swagger
 * /api/meters/dataloggers:
 *   get:
 *     summary: Get data loggers list
 *     description: Retrieve list of all data loggers
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Data loggers list retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/dataloggers', authenticateToken, getDataLoggersList);
/**
 * @swagger
 * /api/meters/{id}/view:
 *   get:
 *     summary: Get meter view
 *     description: Retrieve detailed meter view information
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Meter ID
 *     responses:
 *       200:
 *         description: Meter view retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:id/view', authenticateToken, getMeterView);
/**
 * @swagger
 * /api/meters/{id}:
 *   get:
 *     summary: Get meter by ID
 *     description: Retrieve a specific meter by its ID
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Meter ID
 *     responses:
 *       200:
 *         description: Meter retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Meter not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/:id', authenticateToken, getMeterById);

/**
 * @swagger
 * /api/meters:
 *   post:
 *     summary: Create a new meter
 *     description: Create a new meter. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Meters]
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
 *               - meterNumber
 *               - consumerId
 *             properties:
 *               meterNumber:
 *                 type: string
 *                 example: "MTR-12345"
 *               consumerId:
 *                 type: string
 *                 example: "consumer-123"
 *               locationId:
 *                 type: string
 *                 example: "loc-123"
 *     responses:
 *       201:
 *         description: Meter created successfully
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
// Role-based: Only ADMIN or SUPER_ADMIN can create, update, or delete meters
router.post(
  '/',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  validateMeterData(createMeterSchema),
  createMeter
);
/**
 * @swagger
 * /api/meters/{id}:
 *   put:
 *     summary: Update meter
 *     description: Update an existing meter. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Meter ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               meterNumber:
 *                 type: string
 *                 example: "MTR-12345"
 *               status:
 *                 type: string
 *                 enum: [active, inactive, maintenance]
 *                 example: "active"
 *     responses:
 *       200:
 *         description: Meter updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Meter not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.put(
  '/:id',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  validateMeterData(updateMeterSchema),
  updateMeter
);
/**
 * @swagger
 * /api/meters/{id}:
 *   delete:
 *     summary: Delete meter
 *     description: Delete a meter. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Meters]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Meter ID
 *     responses:
 *       200:
 *         description: Meter deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Meter not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.delete('/:id', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), deleteMeter);

export default router;
