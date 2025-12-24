import express from 'express';
import {
  activateTenant,
  deactivateTenant,
  deleteTenant,
  getTenant,
  listTenants,
  registerTenant,
  toggleTenantStatus,
  updateTenant,
} from '../controllers/tenantController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/tenants:
 *   post:
 *     summary: Register a new tenant
 *     description: Register a new tenant/organization. Public endpoint (no auth required).
 *     tags: [Tenants]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - appName
 *               - organizationName
 *               - email
 *             properties:
 *               appName:
 *                 type: string
 *                 example: "my-app"
 *               organizationName:
 *                 type: string
 *                 example: "My Organization"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "admin@example.com"
 *     responses:
 *       201:
 *         description: Tenant registered successfully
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
 */
/**
 * @route   POST /api/tenants
 * @desc    Register a new tenant/organization
 * @access  Public (no auth required for registration)
 */
router.post('/', registerTenant);

/**
 * @swagger
 * /api/tenants:
 *   get:
 *     summary: List all tenants
 *     description: Retrieve a list of all tenants with pagination. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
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
 *         description: Tenants retrieved successfully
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
/**
 * @route   GET /api/tenants
 * @desc    List all tenants with pagination
 * @access  Private/Admin
 */
router.get('/', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), listTenants);

/**
 * @swagger
 * /api/tenants/{appId}:
 *   get:
 *     summary: Get tenant by app ID
 *     description: Retrieve tenant details by application ID
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     responses:
 *       200:
 *         description: Tenant retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Tenant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
/**
 * @route   GET /api/tenants/:appId
 * @desc    Get tenant details by appId
 * @access  Private (authenticated users)
 */
router.get('/:appId', authenticateToken, getTenant);

/**
 * @swagger
 * /api/tenants/{appId}:
 *   put:
 *     summary: Update tenant
 *     description: Update tenant details. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               organizationName:
 *                 type: string
 *                 example: "Updated Organization"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "updated@example.com"
 *     responses:
 *       200:
 *         description: Tenant updated successfully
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
/**
 * @route   PUT /api/tenants/:appId
 * @desc    Update tenant details
 * @access  Private/Admin
 */
router.put('/:appId', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), updateTenant);

/**
 * @swagger
 * /api/tenants/{appId}/toggle-status:
 *   patch:
 *     summary: Toggle tenant status
 *     description: Toggle tenant status between ACTIVE and INACTIVE. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     responses:
 *       200:
 *         description: Tenant status toggled successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
/**
 * @route   PATCH /api/tenants/:appId/toggle-status
 * @desc    Toggle tenant status (ACTIVE ↔ INACTIVE)
 * @access  Private/Admin
 */
router.patch(
  '/:appId/toggle-status',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  toggleTenantStatus
);

/**
 * @swagger
 * /api/tenants/{appId}/activate:
 *   patch:
 *     summary: Activate tenant
 *     description: Activate a tenant. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     responses:
 *       200:
 *         description: Tenant activated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
/**
 * @route   PATCH /api/tenants/:appId/activate
 * @desc    Activate a tenant
 * @access  Private/Admin
 */
router.patch(
  '/:appId/activate',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  activateTenant
);

/**
 * @swagger
 * /api/tenants/{appId}/deactivate:
 *   patch:
 *     summary: Deactivate tenant
 *     description: Deactivate a tenant. Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     responses:
 *       200:
 *         description: Tenant deactivated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 */
/**
 * @route   PATCH /api/tenants/:appId/deactivate
 * @desc    Deactivate a tenant
 * @access  Private/Admin
 */
router.patch(
  '/:appId/deactivate',
  authenticateToken,
  authorizeRole(['ADMIN', 'SUPER_ADMIN']),
  deactivateTenant
);

/**
 * @swagger
 * /api/tenants/{appId}:
 *   delete:
 *     summary: Delete tenant
 *     description: Soft-delete a tenant (sets status to DELETED). Requires ADMIN or SUPER_ADMIN role.
 *     tags: [Tenants]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: appId
 *         required: true
 *         schema:
 *           type: string
 *         description: Application ID
 *     responses:
 *       200:
 *         description: Tenant deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalSuccess'
 *       404:
 *         description: Tenant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
/**
 * @route   DELETE /api/tenants/:appId
 * @desc    Soft-delete a tenant (sets status to DELETED)
 * @access  Private/Admin
 */
router.delete('/:appId', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), deleteTenant);

export default router;
