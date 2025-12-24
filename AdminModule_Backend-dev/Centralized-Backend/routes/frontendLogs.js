import express from 'express';
import { appLogger } from '../utils/logger.js';

const router = express.Router();

/**
 * @swagger
 * /api/frontend-logs:
 *   post:
 *     summary: Receive frontend logs
 *     description: Accepts batched frontend logs from the client application and writes them to log files. This endpoint is used by the frontend logger to send console errors, warnings, and other log entries to the backend for centralized logging.
 *     tags: [Logging]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - logs
 *             properties:
 *               logs:
 *                 type: array
 *                 description: Array of log entries from the frontend
 *                 items:
 *                   type: object
 *                   required:
 *                     - level
 *                     - message
 *                     - timestamp
 *                   properties:
 *                     level:
 *                       type: string
 *                       enum: [error, warn, info, debug]
 *                       description: Log level
 *                       example: error
 *                     message:
 *                       type: string
 *                       description: Log message
 *                       example: "Failed to load user data"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                       description: ISO timestamp when the log was created
 *                       example: "2025-01-17T15:30:45.123Z"
 *                     url:
 *                       type: string
 *                       description: URL where the error occurred
 *                       example: "http://localhost:3000/dashboard"
 *                     userAgent:
 *                       type: string
 *                       description: User agent string
 *                       example: "Mozilla/5.0..."
 *                     stack:
 *                       type: string
 *                       description: Error stack trace (for errors)
 *                       example: "Error: Failed to load\n    at Component..."
 *                     context:
 *                       type: object
 *                       description: Additional context data
 *                       additionalProperties: true
 *                     component:
 *                       type: string
 *                       description: React component or module name
 *                       example: "UserDashboard"
 *                     userId:
 *                       type: string
 *                       description: ID of the user who triggered the log
 *                       example: "123"
 *     responses:
 *       200:
 *         description: Logs successfully received and written to files
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 logged:
 *                   type: number
 *                   description: Number of log entries processed
 *                   example: 5
 *       400:
 *         description: Invalid request - logs must be an array
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *       500:
 *         description: Server error while processing logs
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.post('/frontend-logs', express.json(), (req, res) => {
    try {
        const { logs } = req.body;

        if (!Array.isArray(logs)) {
            return res.status(400).json({ error: 'Logs must be an array' });
        }

        // Process each log entry
        logs.forEach(logEntry => {
            const {
                level,
                message,
                timestamp,
                url,
                userAgent,
                stack,
                context,
                component,
                userId
            } = logEntry;

            const logData = {
                source: 'frontend',
                level,
                message,
                timestamp,
                url,
                userAgent,
                stack,
                context: context || {},
                component,
                userId,
                ip: req.ip || req.connection.remoteAddress,
                requestId: req.requestId || 'unknown'
            };

            // Log to appropriate file based on level
            if (level === 'error') {
                appLogger.error('Frontend Error', logData);
            } else if (level === 'warn') {
                appLogger.warn('Frontend Warning', logData);
            } else if (level === 'info') {
                appLogger.info('Frontend Info', logData);
            } else {
                appLogger.debug('Frontend Debug', logData);
            }
        });

        res.status(200).json({ success: true, logged: logs.length });
    } catch (error) {
        appLogger.logError(error, { endpoint: '/api/frontend-logs' });
        res.status(500).json({ error: 'Failed to process logs' });
    }
});

export default router;

