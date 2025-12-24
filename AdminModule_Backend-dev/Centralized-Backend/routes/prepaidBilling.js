import express from 'express';
import {
  getPrepaidBillingStats,
  getPrepaidBillingTable,
} from '../controllers/prepaidBillingController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/prepaid-billing/stats:
 *   get:
 *     summary: Get prepaid billing statistics
 *     description: Retrieve prepaid billing statistics and analytics
 *     tags: [Prepaid Billing]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Prepaid billing statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/stats', authenticateToken, getPrepaidBillingStats);
/**
 * @swagger
 * /api/prepaid-billing/table:
 *   get:
 *     summary: Get prepaid billing table
 *     description: Retrieve prepaid billing table data with pagination
 *     tags: [Prepaid Billing]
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
 *         description: Prepaid billing table retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/table', authenticateToken, getPrepaidBillingTable);

export default router;
