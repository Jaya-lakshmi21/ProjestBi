import jwt from 'jsonwebtoken';

/**
 * Tenant Context Middleware
 * Extracts and attaches tenant information to the request object
 *
 * This middleware extracts tenant identifier from secure sources only:
 * 1. JWT token (appId field) - Primary source, must be valid (not expired)
 * 2. Request headers (x-tenant-id) - Trusted header
 *
 * Note: Query parameters and request body are NOT used for security reasons
 * (client-controlled values could be exploited).
 *
 * The tenant context is used to:
 * - Filter data by tenant
 * - Apply tenant-specific configurations
 * - Enforce tenant isolation
 */

/**
 * Extract tenant ID from various sources in the request
 * @param {Object} req - Express request object
 * @returns {string|null} Tenant identifier or null
 */
const extractTenantId = req => {
  try {
    // Priority 1: Extract from JWT token (appId)
    if (req.user && req.user.appId) {
      return req.user.appId.toString();
    }

    // Priority 2: Extract from headers (only trusted source)
    if (req.headers['x-tenant-id']) {
      return req.headers['x-tenant-id'].toString();
    }

    // Priority 3: Try to extract from JWT token manually (only if valid)
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const JWT_SECRET =
          process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded && decoded.appId) {
          return decoded.appId.toString();
        }
      } catch (jwtError) {
        // ✅ FIXED: Don't decode expired or invalid tokens
        // This prevents extraction of tenant context from expired tokens
        if (jwtError.name === 'TokenExpiredError') {
          console.warn('⚠️  Token expired - cannot extract tenant context securely');
          return null;
        }
        // For other JWT errors (invalid signature, etc.), also return null
        return null;
      }
    }

    return null;
  } catch (error) {
    console.error('Error extracting tenant ID:', error.message);
    return null;
  }
};

/**
 * Get tenant metadata from database (optional)
 * @param {string} tenantId - Tenant identifier
 * @returns {Promise<Object|null>} Tenant metadata or null
 */
const getTenantMetadata = async tenantId => {
  try {
    // If you have a tenants table or config with tenant info
    // You can fetch it here
    // For now, return null as we're using appId as tenant identifier

    // Example implementation if you have tenant configuration:
    // const prisma = require('../config/prisma.js').default;
    // const tenant = await prisma.configs.findFirst({
    //   where: { tenantId },
    //   select: { configKey: true, configValue: true }
    // });
    // return tenant ? { id: tenantId, ...JSON.parse(tenant.configValue) } : null;

    return null;
  } catch (error) {
    console.error('Error fetching tenant metadata:', error.message);
    return null;
  }
};

/**
 * Main tenant context middleware
 * Extracts tenant information and attaches it to the request object
 */
export const tenantContext = async (req, res, next) => {
  try {
    const tenantId = extractTenantId(req);

    // Attach tenant context to request
    req.tenant = {
      id: tenantId,
      identifier: tenantId,
      // Extract from user if available
      appId: req.user?.appId?.toString() || tenantId,
      locationId: req.user?.locationId || null,
      userId: req.user?.userId || null,
      username: req.user?.username || null,
      accessLevel: req.user?.accessLevel || null,
    };

    // Optional: Fetch tenant metadata if needed
    // const metadata = await getTenantMetadata(tenantId);
    // if (metadata) {
    //   req.tenant.metadata = metadata;
    // }

    // Log tenant context for debugging (remove in production)
    if (process.env.NODE_ENV === 'development' && tenantId) {
      console.log('🏢 Tenant Context:', {
        tenantId: req.tenant.id,
        appId: req.tenant.appId,
        locationId: req.tenant.locationId,
        userId: req.tenant.userId,
        path: req.path,
        method: req.method,
      });
    }

    next();
  } catch (error) {
    console.error('❌ Tenant context middleware error:', error);
    // Don't block the request, just attach null tenant
    req.tenant = {
      id: null,
      identifier: null,
      error: error.message,
    };
    next();
  }
};

/**
 * Require tenant context middleware
 * Ensures that tenant context is present before proceeding
 * Returns 400 error if tenant ID is not found
 */
export const requireTenantContext = (req, res, next) => {
  if (!req.tenant || !req.tenant.id) {
    return res.status(400).json({
      success: false,
      message: 'Tenant context is required',
      error:
        'Missing tenant identifier in request. Please provide tenant ID via JWT token, headers, query, or body.',
    });
  }
  next();
};

/**
 * Get tenant ID from request
 * Utility function to extract tenant ID from request object
 * @param {Object} req - Express request object
 * @returns {string|null} Tenant identifier
 */
export const getTenantId = req => {
  return req.tenant?.id || req.tenant?.identifier || null;
};

/**
 * Get tenant app ID from request
 * Utility function to extract app ID (tenant) from request object
 * @param {Object} req - Express request object
 * @returns {string|null} App/Tenant identifier
 */
export const getTenantAppId = req => {
  return req.tenant?.appId || req.tenant?.id || null;
};
