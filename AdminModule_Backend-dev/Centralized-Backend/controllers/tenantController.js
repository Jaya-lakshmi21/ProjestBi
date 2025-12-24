import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import ResponseUtils from '../utils/ResponseUtils.js';
import { hashPassword, validatePasswordStrength } from '../utils/passwordUtils.js';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || JWT_SECRET;
const JWT_REFRESH_EXPIRES_IN_DAYS = parseInt(process.env.JWT_REFRESH_EXPIRES_IN_DAYS || '7', 10);

/**
 * Generate unique app ID for tenant
 * @returns {string} Unique app ID
 */
const generateAppId = () => {
  const randomBytes = crypto.randomBytes(8).toString('hex');
  const timestamp = Date.now().toString(36);
  return `app_${timestamp}_${randomBytes}`;
};

/**
 * Generate subdomain
 * @param {string} name - Organization name
 * @returns {string} Subdomain
 */
const generateSubdomain = name => {
  // Clean name: lowercase, remove special chars, replace spaces with hyphens
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 50);

  return clean;
};

/**
 * Validate subdomain uniqueness
 * @param {string} subdomain - Subdomain to check
 * @returns {Promise<boolean>} True if available
 */
const isSubdomainAvailable = async subdomain => {
  const existing = await prisma.organizations.findUnique({
    where: { subdomain },
  });
  return !existing;
};

/**
 * Generate a unique subdomain
 * @param {string} baseSubdomain - Base subdomain
 * @returns {Promise<string>} Unique subdomain
 */
const getUniqueSubdomain = async baseSubdomain => {
  let subdomain = baseSubdomain;
  let counter = 1;

  while (!(await isSubdomainAvailable(subdomain))) {
    subdomain = `${baseSubdomain}-${counter}`;
    counter++;
  }

  return subdomain;
};

/**
 * Generate JWT tokens for user
 * @param {Object} user - User data
 * @param {string} appId - Tenant appId
 * @returns {Object} Access and refresh tokens
 */
const generateTokens = (user, appId) => {
  const accessToken = jwt.sign(
    {
      userId: user.id,
      username: user.username,
      email: user.email,
      appId: appId, // ✅ Tenant identifier
      roleId: user.roleId,
      accessLevel: user.accessLevel,
      type: 'USER',
    },
    JWT_SECRET,
    { expiresIn: '15m' } // Short-lived access token
  );

  const refreshToken = jwt.sign(
    {
      userId: user.id,
      appId: appId,
    },
    JWT_REFRESH_SECRET,
    { expiresIn: `${JWT_REFRESH_EXPIRES_IN_DAYS}d` }
  );

  return { accessToken, refreshToken };
};

/**
 * POST /api/tenants
 * Register a new tenant/organization with admin user
 */
export const registerTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const {
      name,
      email,
      phone,
      settings,
      admin: { firstName, lastName, username, password, adminEmail },
    } = req.body;

    // Validate required fields
    if (!name || !email) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Organization name and email are required',
        traceId,
      });
    }

    if (!firstName || !lastName || !username || !password || !adminEmail) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Admin details (firstName, lastName, username, password, adminEmail) are required',
        traceId,
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email) || !emailRegex.test(adminEmail)) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'INVALID_EMAIL',
        message: 'Invalid email format',
        traceId,
      });
    }

    // Check if organization email already exists
    const existingOrg = await prisma.organizations.findFirst({
      where: { email },
    });

    if (existingOrg) {
      return ResponseUtils.sendError(res, {
        statusCode: 409,
        code: 'EMAIL_EXISTS',
        message: 'An organization with this email already exists',
        traceId,
      });
    }

    // Check if username already exists
    const existingUser = await prisma.users.findFirst({
      where: { username },
    });

    if (existingUser) {
      return ResponseUtils.sendError(res, {
        statusCode: 409,
        code: 'USERNAME_EXISTS',
        message: 'Username already exists',
        traceId,
      });
    }

    // Check if admin email already exists
    const existingAdmin = await prisma.users.findFirst({
      where: { email: adminEmail },
    });

    if (existingAdmin) {
      return ResponseUtils.sendError(res, {
        statusCode: 409,
        code: 'ADMIN_EMAIL_EXISTS',
        message: 'Admin email already exists',
        traceId,
      });
    }

    // Generate unique identifiers
    const appId = generateAppId();
    const baseSubdomain = generateSubdomain(name);
    const subdomain = await getUniqueSubdomain(baseSubdomain);

    // Validate and hash admin password securely
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.valid) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'WEAK_PASSWORD',
        message: 'Password does not meet security requirements',
        errors: passwordValidation.errors,
        traceId,
      });
    }
    const hashedPassword = await hashPassword(password);

    // Use transaction to create organization and admin user atomically
    const result = await prisma.$transaction(async tx => {
      // 1. Create organization
      const organization = await tx.organizations.create({
        data: {
          appId,
          name,
          subdomain,
          email,
          phone: phone || null,
          status: 'ACTIVE',
          settings: settings || {},
        },
      });

      // 2. Create admin user
      const adminUser = await tx.users.create({
        data: {
          username,
          email: adminEmail,
          password: hashedPassword, // ✅ Hashed password
          firstName,
          lastName,
          phone: phone || null,
          isActive: true,
          accessLevel: 'ADMIN', // ✅ Admin access level
          appId: appId, // ✅ Link to tenant
          roles: undefined, // Will be set below if roles exist
        },
      });

      return { organization, adminUser };
    });

    // Also create a custom setup config
    await prisma.configs.create({
      data: {
        tenantId: appId,
        configKey: 'tenant.setup.complete',
        configValue: JSON.stringify({
          setupDate: new Date().toISOString(),
          subdomain,
        }),
        version: 1,
      },
    });

    // 4. Generate JWT tokens for the admin user
    const { accessToken, refreshToken } = generateTokens(result.adminUser, appId);

    // 5. Store refresh token in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + JWT_REFRESH_EXPIRES_IN_DAYS);

    await prisma.refresh_tokens.create({
      data: {
        userId: result.adminUser.id,
        token: refreshToken,
        expiresAt,
      },
    });

    // Return both organization and admin info
    return ResponseUtils.sendSuccess(res, {
      data: {
        organization: {
          id: result.organization.id,
          appId: result.organization.appId,
          name: result.organization.name,
          subdomain: result.organization.subdomain,
          email: result.organization.email,
          phone: result.organization.phone,
          status: result.organization.status,
          createdAt: result.organization.createdAt,
        },
        admin: {
          id: result.adminUser.id,
          username: result.adminUser.username,
          email: result.adminUser.email,
          firstName: result.adminUser.firstName,
          lastName: result.adminUser.lastName,
          accessLevel: result.adminUser.accessLevel,
          appId: result.adminUser.appId,
        },
        auth: {
          accessToken,
          refreshToken,
          tokenType: 'Bearer',
          expiresIn: '15m',
          refreshExpiresIn: `${JWT_REFRESH_EXPIRES_IN_DAYS}d`,
        },
        subdomain: {
          value: subdomain,
          url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/${subdomain}`,
          apiUrl: `${process.env.BACKEND_URL || 'http://localhost:4826'}/api`,
        },
      },
      message: 'Tenant registered successfully with admin user',
      traceId,
    });
  } catch (error) {
    console.error('Tenant registration error:', error);
    return ResponseUtils.handleControllerError(error, res, 'registerTenant', traceId);
  }
};

/**
 * GET /api/tenants/:appId
 * Get tenant details by appId
 */
export const getTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;

    const organization = await prisma.organizations.findUnique({
      where: { appId },
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        phone: true,
        status: true,
        settings: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!organization) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: organization,
      message: 'Tenant details retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get tenant error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getTenant', traceId);
  }
};

/**
 * GET /api/tenants
 * List all tenants with pagination
 */
export const listTenants = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const skip = parseInt(req.query.skip) || 0;
    const take = parseInt(req.query.take) || 50;
    const status = req.query.status;
    const includeDeleted = req.query.includeDeleted === 'true';

    // By default, exclude soft-deleted tenants unless explicitly requested
    let where = {};
    if (status) {
      where.status = status;
    } else if (!includeDeleted) {
      // Exclude DELETED by default
      where.status = {
        not: 'DELETED',
      };
    }

    const [data, total] = await Promise.all([
      prisma.organizations.findMany({
        where,
        skip,
        take,
        select: {
          id: true,
          appId: true,
          name: true,
          subdomain: true,
          email: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.organizations.count({ where }),
    ]);

    return ResponseUtils.sendSuccess(res, {
      data,
      meta: ResponseUtils.paginationMeta({
        currentPage: Math.floor(skip / take) + 1,
        pageSize: take,
        totalCount: total,
      }),
      message: 'Tenants retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('List tenants error:', error);
    return ResponseUtils.handleControllerError(error, res, 'listTenants', traceId);
  }
};

/**
 * PUT /api/tenants/:appId
 * Update tenant details
 */
export const updateTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;
    const { name, phone, settings, status } = req.body;

    // Check if tenant exists
    const existing = await prisma.organizations.findUnique({
      where: { appId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    // Build update data
    const updateData = {};
    if (name) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (settings) updateData.settings = settings;
    if (status) updateData.status = status;

    const updated = await prisma.organizations.update({
      where: { appId },
      data: updateData,
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        phone: true,
        status: true,
        settings: true,
        updatedAt: true,
      },
    });

    return ResponseUtils.sendSuccess(res, {
      data: updated,
      message: 'Tenant updated successfully',
      traceId,
    });
  } catch (error) {
    console.error('Update tenant error:', error);
    return ResponseUtils.handleControllerError(error, res, 'updateTenant', traceId);
  }
};

/**
 * PATCH /api/tenants/:appId/toggle-status
 * Toggle tenant status between ACTIVE and INACTIVE
 */
export const toggleTenantStatus = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;

    // Check if tenant exists
    const existing = await prisma.organizations.findUnique({
      where: { appId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    // Toggle status
    const newStatus = existing.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    const updated = await prisma.organizations.update({
      where: { appId },
      data: {
        status: newStatus,
      },
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        status: true,
        updatedAt: true,
      },
    });

    return ResponseUtils.sendSuccess(res, {
      data: {
        ...updated,
        previousStatus: existing.status,
        newStatus: updated.status,
      },
      message: `Tenant ${newStatus === 'ACTIVE' ? 'activated' : 'deactivated'} successfully`,
      traceId,
    });
  } catch (error) {
    console.error('Toggle tenant status error:', error);
    return ResponseUtils.handleControllerError(error, res, 'toggleTenantStatus', traceId);
  }
};

/**
 * PATCH /api/tenants/:appId/activate
 * Activate a tenant
 */
export const activateTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;

    const existing = await prisma.organizations.findUnique({
      where: { appId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    if (existing.status === 'ACTIVE') {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'ALREADY_ACTIVE',
        message: 'Tenant is already active',
        traceId,
      });
    }

    const updated = await prisma.organizations.update({
      where: { appId },
      data: { status: 'ACTIVE' },
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        status: true,
        updatedAt: true,
      },
    });

    return ResponseUtils.sendSuccess(res, {
      data: updated,
      message: 'Tenant activated successfully',
      traceId,
    });
  } catch (error) {
    console.error('Activate tenant error:', error);
    return ResponseUtils.handleControllerError(error, res, 'activateTenant', traceId);
  }
};

/**
 * PATCH /api/tenants/:appId/deactivate
 * Deactivate a tenant
 */
export const deactivateTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;

    const existing = await prisma.organizations.findUnique({
      where: { appId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    if (existing.status === 'INACTIVE') {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'ALREADY_INACTIVE',
        message: 'Tenant is already inactive',
        traceId,
      });
    }

    const updated = await prisma.organizations.update({
      where: { appId },
      data: { status: 'INACTIVE' },
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        status: true,
        updatedAt: true,
      },
    });

    return ResponseUtils.sendSuccess(res, {
      data: updated,
      message: 'Tenant deactivated successfully',
      traceId,
    });
  } catch (error) {
    console.error('Deactivate tenant error:', error);
    return ResponseUtils.handleControllerError(error, res, 'deactivateTenant', traceId);
  }
};

/**
 * DELETE /api/tenants/:appId
 * Soft-delete a tenant (sets status to DELETED)
 */
export const deleteTenant = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { appId } = req.params;

    const existing = await prisma.organizations.findUnique({
      where: { appId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'TENANT_NOT_FOUND',
        message: 'Tenant not found',
        traceId,
      });
    }

    if (existing.status === 'DELETED') {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'ALREADY_DELETED',
        message: 'Tenant is already deleted',
        traceId,
      });
    }

    // Soft delete by setting status to DELETED
    const updated = await prisma.organizations.update({
      where: { appId },
      data: { status: 'DELETED' },
      select: {
        id: true,
        appId: true,
        name: true,
        subdomain: true,
        email: true,
        status: true,
        updatedAt: true,
      },
    });

    return ResponseUtils.sendSuccess(res, {
      data: updated,
      message: 'Tenant deleted successfully (soft-deleted)',
      traceId,
    });
  } catch (error) {
    console.error('Delete tenant error:', error);
    return ResponseUtils.handleControllerError(error, res, 'deleteTenant', traceId);
  }
};
