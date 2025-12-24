import express from 'express';
import logger from '../utils/logger.js';

const router = express.Router();

/**
 * POST /api/frontend-logs
 * Receives frontend logs and writes them to files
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
                logger.error('Frontend Error', logData);
            } else if (level === 'warn') {
                logger.warn('Frontend Warning', logData);
            } else if (level === 'info') {
                logger.info('Frontend Info', logData);
            } else {
                logger.debug('Frontend Debug', logData);
            }
        });

        res.status(200).json({ success: true, logged: logs.length });
    } catch (error) {
        logger.logError(error, { endpoint: '/api/frontend-logs' });
        res.status(500).json({ error: 'Failed to process logs' });
    }
});

export default router;

