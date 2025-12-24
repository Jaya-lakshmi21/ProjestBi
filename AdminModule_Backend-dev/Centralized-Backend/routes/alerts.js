// routes/alerts.js
import express from 'express';
import {
  listTamperEvents,
  getMeterSuggestionsController,
  getTamperTypeOptionsController,
} from '../controllers/alertsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/alerts:
 *   get:
 *     summary: List tamper events
 *     description: Retrieve a list of tamper detection events
 *     tags: [Alerts]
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
 *         description: Tamper events retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/', authenticateToken, listTamperEvents);
/**
 * @swagger
 * /api/alerts/meter-suggestions:
 *   get:
 *     summary: Get meter suggestions
 *     description: Retrieve meter suggestions for alert creation
 *     tags: [Alerts]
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
 *         description: Meter suggestions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/meter-suggestions', authenticateToken, getMeterSuggestionsController);
/**
 * @swagger
 * /api/alerts/tamper-type-options:
 *   get:
 *     summary: Get tamper type options
 *     description: Retrieve available tamper type options
 *     tags: [Alerts]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Tamper type options retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/tamper-type-options', authenticateToken, getTamperTypeOptionsController);

export default router;
