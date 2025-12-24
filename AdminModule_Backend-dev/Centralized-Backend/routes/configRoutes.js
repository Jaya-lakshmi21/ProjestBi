import express from 'express';
import {
  createConfigs,
  getConfigByKey,
  updateConfigByKey,
  deleteConfigByKey,
  listConfigsForTenant,
  getConfigVersionsByKey,
  deleteAllVersions,
  rollbackConfigByKey,
} from '../controllers/configController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}/versions:
 *   get:
 *     summary: Get config versions
 *     description: Retrieve version history for a specific configuration key
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     responses:
 *       200:
 *         description: Config versions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:tenantId/:configKey/versions', authenticateToken, getConfigVersionsByKey);
/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}:
 *   get:
 *     summary: Get config by key
 *     description: Retrieve a specific configuration value by key
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     responses:
 *       200:
 *         description: Config retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Config not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
router.get('/:tenantId/:configKey', authenticateToken, getConfigByKey);
/**
 * @swagger
 * /api/configs/{tenantId}:
 *   get:
 *     summary: List configs for tenant
 *     description: Retrieve all configurations for a specific tenant
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *     responses:
 *       200:
 *         description: Configs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.get('/:tenantId', authenticateToken, listConfigsForTenant);

/**
 * @swagger
 * /api/configs:
 *   post:
 *     summary: Create configurations
 *     description: Create new configurations. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Config]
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
 *               - tenantId
 *               - configs
 *             properties:
 *               tenantId:
 *                 type: string
 *                 example: "tenant-123"
 *               configs:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     key:
 *                       type: string
 *                       example: "feature_flag"
 *                     value:
 *                       type: object
 *     responses:
 *       201:
 *         description: Configs created successfully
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
// Role-based: Only ADMIN or SUPER_ADMIN can manage configs
router.post('/', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), createConfigs);
/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}:
 *   put:
 *     summary: Update config by key
 *     description: Update a configuration value. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - value
 *             properties:
 *               value:
 *                 type: object
 *                 description: New configuration value
 *     responses:
 *       200:
 *         description: Config updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.put(
  '/:tenantId/:configKey',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  updateConfigByKey
);
/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}:
 *   delete:
 *     summary: Delete config by key
 *     description: Delete a configuration. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     responses:
 *       200:
 *         description: Config deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.delete(
  '/:tenantId/:configKey',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  deleteConfigByKey
);
/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}/all:
 *   delete:
 *     summary: Delete all config versions
 *     description: Delete all versions of a configuration. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     responses:
 *       200:
 *         description: All config versions deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.delete(
  '/:tenantId/:configKey/all',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  deleteAllVersions
);
/**
 * @swagger
 * /api/configs/{tenantId}/{configKey}/rollback:
 *   post:
 *     summary: Rollback config
 *     description: Rollback a configuration to a previous version. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Config]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: tenantId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tenant ID
 *       - in: path
 *         name: configKey
 *         required: true
 *         schema:
 *           type: string
 *         description: Configuration key
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - versionId
 *             properties:
 *               versionId:
 *                 type: string
 *                 example: "version-123"
 *     responses:
 *       200:
 *         description: Config rolled back successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
router.post(
  '/:tenantId/:configKey/rollback',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  rollbackConfigByKey
);

export default router;
