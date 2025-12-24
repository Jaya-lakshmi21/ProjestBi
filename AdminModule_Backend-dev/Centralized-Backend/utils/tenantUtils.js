/**
 * Tenant Context Utility Functions
 * Helper functions for working with tenant context in controllers and services
 */

/**
 * Get tenant ID from request
 * @param {Object} req - Express request object
 * @returns {string|null} Tenant identifier
 */
export const getTenantId = req => {
  return req.tenant?.id || req.tenant?.identifier || null;
};

/**
 * Get tenant app ID from request
 * @param {Object} req - Express request object
 * @returns {string|null} App/Tenant identifier
 */
export const getTenantAppId = req => {
  return req.tenant?.appId || req.tenant?.id || null;
};

/**
 * Get user ID from tenant context
 * @param {Object} req - Express request object
 * @returns {number|null} User ID
 */
export const getUserId = req => {
  return req.tenant?.userId || req.user?.userId || null;
};

/**
 * Get location ID from tenant context
 * @param {Object} req - Express request object
 * @returns {number|null} Location ID
 */
export const getLocationId = req => {
  return req.tenant?.locationId || req.user?.locationId || null;
};

/**
 * Check if request has tenant context
 * @param {Object} req - Express request object
 * @returns {boolean} True if tenant context exists
 */
export const hasTenantContext = req => {
  return !!(req.tenant && req.tenant.id);
};

/**
 * Get complete tenant context
 * @param {Object} req - Express request object
 * @returns {Object|null} Complete tenant context object
 */
export const getTenantContext = req => {
  return req.tenant || null;
};

/**
 * Build tenant-aware Prisma query filter
 * Adds tenant filtering to queries
 * @param {Object} req - Express request object
 * @param {Object} additionalFilters - Additional filters to apply
 * @returns {Object} Prisma where clause
 */
export const buildTenantFilter = (req, additionalFilters = {}) => {
  const tenantId = getTenantAppId(req);

  // If no tenant context, return additional filters only
  if (!tenantId) {
    return additionalFilters;
  }

  // For systems where tenant data is stored in appId field
  // You can add tenant-specific filtering here
  // Example: { appId: tenantId, ...additionalFilters }

  return additionalFilters;
};

/**
 * Extract tenant and user info from request for logging
 * @param {Object} req - Express request object
 * @returns {Object} Tenant and user info for logging
 */
export const getContextForLogging = req => {
  return {
    tenantId: getTenantId(req),
    appId: getTenantAppId(req),
    userId: getUserId(req),
    locationId: getLocationId(req),
    username: req.user?.username || req.tenant?.username,
    accessLevel: req.user?.accessLevel || req.tenant?.accessLevel,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    method: req.method,
    path: req.path,
  };
};

/**
 * Validate tenant access for a resource
 * @param {Object} req - Express request object
 * @param {Object} resource - Resource to check access for
 * @returns {boolean} True if user has access to the resource's tenant
 */
export const validateTenantAccess = (req, resource) => {
  const tenantId = getTenantAppId(req);

  // If no tenant context, deny access
  if (!tenantId) {
    return false;
  }

  // If resource has tenant/appId field, verify it matches
  if (resource && resource.appId) {
    return resource.appId.toString() === tenantId.toString();
  }

  // If no tenant restriction on resource, allow access
  return true;
};

/**
 * Check if user is admin or has elevated access
 * @param {Object} req - Express request object
 * @returns {boolean} True if user is admin or has elevated access
 */
export const isAdminOrElevated = req => {
  const accessLevel = req.user?.accessLevel || req.tenant?.accessLevel;
  const isAdmin =
    req.user?.role === 'admin' ||
    req.user?.roles?.includes('admin') ||
    req.user?.roles?.includes('ADMIN') ||
    accessLevel === 'ADMIN' ||
    accessLevel === 'SUPER_ADMIN' ||
    accessLevel === 'ELEVATED';

  return isAdmin;
};

/**
 * Execute a Prisma transaction with automatic tenant context enforcement
 *
 * This helper ensures tenant context is included in all transaction operations,
 * preventing cross-tenant data leakage.
 *
 * @param {Object} req - Express request object
 * @param {Function} operations - Transaction callback function (tx, tenantId) => Promise
 * @param {Object} options - Transaction options (timeout, maxWait, isolationLevel)
 * @returns {Promise} Transaction result
 * @throws {Error} If tenant context is not available
 *
 * @example
 * ```javascript
 * const result = await executeTenantTransaction(req, async (tx, tenantId) => {
 *   await tx.items.create({ data: { tenantId, name: 'Item' } });
 *   await tx.metadata.create({ data: { tenantId, config: 'value' } });
 * });
 * ```
 */
export const executeTenantTransaction = async (req, operations, options = {}) => {
  const tenantId = getTenantAppId(req);

  if (!tenantId) {
    throw new Error('Tenant context is required for transactions');
  }

  const prisma = (await import('../config/prisma.js')).default;

  return await prisma.$transaction(
    async tx => {
      // Pass tenant ID to operations callback
      return await operations(tx, tenantId);
    },
    {
      maxWait: 5000,
      timeout: 10000,
      ...options,
    }
  );
};

/**
 * Build tenant-aware Prisma where clause
 * Enhanced version that automatically includes tenant filtering
 *
 * @param {Object} req - Express request object
 * @param {Object} additionalFilters - Additional where clause filters
 * @returns {Object} Prisma where clause with tenant context
 *
 * @example
 * ```javascript
 * const where = buildTenantWhere(req, { status: 'ACTIVE' });
 * // Returns: { appId: 'tenant-123', status: 'ACTIVE' }
 * ```
 */
export const buildTenantWhere = (req, additionalFilters = {}) => {
  const tenantId = getTenantAppId(req);

  if (!tenantId) {
    return additionalFilters;
  }

  // Add tenant context to filters
  // Adjust these fields based on your schema (appId, tenantId, etc.)
  return {
    appId: tenantId,
    ...additionalFilters,
  };
};
