import express from 'express';
import { archiveOldData, cleanTxtFiles } from '../controllers/archiveController.js';

const router = express.Router();

/**
 * @swagger
 * /api/archive:
 *   post:
 *     summary: Archive old data
 *     description: Archive old data from predefined tables. Maintains specified retention period in public database, archives older data. Can accept parameters via request body (JSON) or query string.
 *     tags: [Archive]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               months:
 *                 type: number
 *                 description: Number of months to retain (e.g., 4 months = 120 days). Alternative to days parameter.
 *                 example: 3
 *               days:
 *                 type: integer
 *                 description: Number of days to retain (data older than this will be archived). Default is 90 days. Alternative to months parameter.
 *                 minimum: 1
 *                 example: 90
 *               exportPath:
 *                 type: string
 *                 description: Absolute path to save CSV export files (optional)
 *                 example: "D:/backups"
 *     parameters:
 *       - in: query
 *         name: months
 *         schema:
 *           type: number
 *         description: Number of months to retain (alternative to days)
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Number of days to retain (default 90)
 *       - in: query
 *         name: exportPath
 *         schema:
 *           type: string
 *         description: Absolute path to save CSV export files
 *     responses:
 *       200:
 *         description: Data archived successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Data archiving completed. Kept last 90 days, archived older data."
 *                 data:
 *                   type: object
 *                   properties:
 *                     retentionDays:
 *                       type: integer
 *                     tablesProcessed:
 *                       type: integer
 *                     totalRowsArchived:
 *                       type: integer
 *                     totalRowsDeleted:
 *                       type: integer
 *                     results:
 *                       type: array
 *       400:
 *         description: Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.post('/', archiveOldData);

/**
 * @swagger
 * /api/archive/clean-txt-files:
 *   post:
 *     summary: Clean old XML/text files
 *     description: Delete old .xml files older than specified retention period. Can accept parameters via request body (JSON) or query string. Uses TXT_FILES_DIRECTORY from .env by default.
 *     tags: [Archive]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               days:
 *                 type: integer
 *                 description: Number of days to retain (files older than this will be deleted). Default is 90 days.
 *                 minimum: 1
 *                 example: 90
 *               directory:
 *                 type: string
 *                 description: Directory path to scan for .xml files (optional, uses TXT_FILES_DIRECTORY from .env if not provided)
 *                 example: "D:/xml_files"
 *               recursive:
 *                 type: boolean
 *                 description: Whether to scan subdirectories recursively (default false)
 *                 example: false
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Number of days to retain (default 90)
 *       - in: query
 *         name: directory
 *         schema:
 *           type: string
 *         description: Directory path to scan (uses .env TXT_FILES_DIRECTORY if not provided)
 *       - in: query
 *         name: recursive
 *         schema:
 *           type: boolean
 *         description: Scan subdirectories recursively (default false)
 *     responses:
 *       200:
 *         description: Text files cleaned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: ".xml files cleanup completed successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     filesScanned:
 *                       type: integer
 *                     filesDeleted:
 *                       type: integer
 *                     filesSkipped:
 *                       type: integer
 *                     duration:
 *                       type: string
 *       400:
 *         description: Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *   get:
 *     summary: Clean old XML/text files (GET)
 *     description: Delete old .xml files older than specified retention period. GET method for convenience. Can accept parameters via query string.
 *     tags: [Archive]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Number of days to retain (default 90)
 *       - in: query
 *         name: directory
 *         schema:
 *           type: string
 *         description: Directory path to scan (uses .env TXT_FILES_DIRECTORY if not provided)
 *       - in: query
 *         name: recursive
 *         schema:
 *           type: boolean
 *         description: Scan subdirectories recursively (default false)
 *     responses:
 *       200:
 *         description: Text files cleaned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: ".xml files cleanup completed successfully"
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.post('/clean-txt-files', cleanTxtFiles);

// GET /api/archive-old-data/clean-txt-files - Also support GET for convenience
router.get('/clean-txt-files', cleanTxtFiles);

export default router;
