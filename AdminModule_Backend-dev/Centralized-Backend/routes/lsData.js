import express from 'express';
import { getConsumptionByDateRange } from '../controllers/lsDataController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/lsdata/consumption:
 *   get:
 *     summary: Get consumption by date range
 *     description: Retrieve line section consumption data for a specific date range
 *     tags: [LS Data]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         required: true
 *         description: Start date (YYYY-MM-DD)
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         required: true
 *         description: End date (YYYY-MM-DD)
 *       - in: query
 *         name: lineSectionId
 *         schema:
 *           type: string
 *         description: Line Section ID (optional)
 *     responses:
 *       200:
 *         description: Consumption data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       400:
 *         description: Bad request - Invalid date range
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/consumption', authenticateToken, getConsumptionByDateRange);

export default router;
