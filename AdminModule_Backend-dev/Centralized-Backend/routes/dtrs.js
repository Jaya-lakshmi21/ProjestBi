import express from 'express';
import {
  getDTRTable,
  getFeedersForDTR,
  getDTRAlerts,
  getDTRAlertsTrends,
  getFeederStats,
  getInstantaneousStats,
  getConsolidatedDTRStats,
  getDTRConsumptionAnalytics,
  getIndividualDTRAlerts,
  getKVAMetrics,
  getDTRFilterOptions,
  getCommCount,
  getFilterOptions,
  getAllMetersData,
  searchDTRs,
  updateDTRStatus,
  getUnifiedDTRData,
} from '../controllers/dtrController.js';
import { populateUserFromCookies } from '../utils/cookieUtils.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();

router.use(populateUserFromCookies);

/**
 * @swagger
 * /api/dtrs:
 *   get:
 *     summary: Get DTR table
 *     description: Retrieve DTR (Distribution Transformer) table data
 *     tags: [DTRs]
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
 *         description: DTR table retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, getDTRTable);
/**
 * @swagger
 * /api/dtrs/unified-data:
 *   get:
 *     summary: Get unified DTR data
 *     description: Retrieve unified DTR data from all sources
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Unified DTR data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/unified-data', authenticateToken, getUnifiedDTRData);
/**
 * @swagger
 * /api/dtrs/all-meters:
 *   get:
 *     summary: Get all meters data
 *     description: Retrieve all meters data for DTRs
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Meters data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/all-meters', authenticateToken, getAllMetersData);
/**
 * @swagger
 * /api/dtrs/search:
 *   get:
 *     summary: Search DTRs
 *     description: Search for DTRs by various criteria
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Search query
 *     responses:
 *       200:
 *         description: DTRs found successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/search', authenticateToken, searchDTRs);
/**
 * @swagger
 * /api/dtrs/meter-status:
 *   get:
 *     summary: Get meter communication status
 *     description: Retrieve meter communication status and counts
 *     tags: [DTRs]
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
router.get('/meter-status', authenticateToken, getCommCount);
/**
 * @swagger
 * /api/dtrs/filter-options:
 *   get:
 *     summary: Get DTR filter options
 *     description: Retrieve available filter options for DTRs
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Filter options retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/filter-options', authenticateToken, getDTRFilterOptions);
/**
 * @swagger
 * /api/dtrs/stats:
 *   get:
 *     summary: Get consolidated DTR statistics
 *     description: Retrieve consolidated statistics for all DTRs
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: DTR statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/stats', authenticateToken, getConsolidatedDTRStats);
/**
 * @swagger
 * /api/dtrs/alerts:
 *   get:
 *     summary: Get DTR alerts
 *     description: Retrieve all DTR alerts
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: DTR alerts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/alerts', authenticateToken, getDTRAlerts);
/**
 * @swagger
 * /api/dtrs/alerts/trends:
 *   get:
 *     summary: Get DTR alert trends
 *     description: Retrieve DTR alert trends and analytics
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Alert trends retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/alerts/trends', authenticateToken, getDTRAlertsTrends);
/**
 * @swagger
 * /api/dtrs/filter/filter-options:
 *   get:
 *     summary: Get filter options
 *     description: Retrieve filter options for DTR filtering
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Filter options retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/filter/filter-options', authenticateToken, getFilterOptions);

/**
 * @swagger
 * /api/dtrs/{dtrId}:
 *   get:
 *     summary: Get feeders for DTR
 *     description: Retrieve feeders associated with a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: Feeders retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
// Parameterized routes must come AFTER specific routes
router.get('/:dtrId', authenticateToken, getFeedersForDTR);
/**
 * @swagger
 * /api/dtrs/{dtrId}/feederStats:
 *   get:
 *     summary: Get feeder statistics
 *     description: Retrieve feeder statistics for a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: Feeder statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:dtrId/feederStats', authenticateToken, getFeederStats);
/**
 * @swagger
 * /api/dtrs/{dtrId}/consumptionAnalytics:
 *   get:
 *     summary: Get DTR consumption analytics
 *     description: Retrieve consumption analytics for a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: Consumption analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:dtrId/consumptionAnalytics', authenticateToken, getDTRConsumptionAnalytics);
/**
 * @swagger
 * /api/dtrs/{dtrId}/instantaneousStats:
 *   get:
 *     summary: Get instantaneous statistics
 *     description: Retrieve instantaneous statistics for a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: Instantaneous statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:dtrId/instantaneousStats', authenticateToken, getInstantaneousStats);
/**
 * @swagger
 * /api/dtrs/{dtrId}/alerts:
 *   get:
 *     summary: Get individual DTR alerts
 *     description: Retrieve alerts for a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: DTR alerts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:dtrId/alerts', authenticateToken, getIndividualDTRAlerts);
/**
 * @swagger
 * /api/dtrs/{dtrId}/kvaMetrics:
 *   get:
 *     summary: Get KVA metrics
 *     description: Retrieve KVA (kilovolt-ampere) metrics for a specific DTR
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     responses:
 *       200:
 *         description: KVA metrics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:dtrId/kvaMetrics', authenticateToken, getKVAMetrics);

/**
 * @swagger
 * /api/dtrs/{dtrId}/status:
 *   put:
 *     summary: Update DTR status
 *     description: Update the status of a DTR. Requires ADMIN or AE role.
 *     tags: [DTRs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: dtrId
 *         required: true
 *         schema:
 *           type: string
 *         description: DTR ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive, maintenance]
 *                 example: "active"
 *     responses:
 *       200:
 *         description: DTR status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       403:
 *         description: Forbidden - Insufficient permissions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
// Role-based: Only ADMIN or SUPER_ADMIN can update DTR status
router.put(
  '/:dtrId/status',
  authenticateToken,
  authorizeRole(['ADMIN', 'AE']),
  updateDTRStatus
);

export default router;
