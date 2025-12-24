/**
 * Tenant Security Patterns - Implementation Examples
 *
 * Demonstrates:
 * 1. Using requireTenantContext middleware on sensitive endpoints
 * 2. Using executeTenantTransaction for safe transactions
 * 3. Using buildTenantWhere for automatic tenant filtering
 */

import { requireTenantContext } from '../middleware/tenantContext.js';
import {
  buildTenantWhere,
  executeTenantTransaction,
  getTenantId,
  validateTenantAccess,
} from '../utils/tenantUtils.js';

// ============================================================================
// EXAMPLE 1: Sensitive Endpoint with requireTenantContext
// ============================================================================

/**
 * Route definition with tenant context enforcement
 * The requireTenantContext middleware will reject requests without tenant ID
 */
const sensitiveRoutes = router => {
  // ✅ Protected endpoint - requires tenant context
  router.post('/api/sensitive/create', requireTenantContext, createSensitiveResource);

  // ✅ Protected endpoint with additional auth
  router.put('/api/sensitive/:id', requireTenantContext, updateSensitiveResource);

  // ⚠️ Public endpoint - no tenant context required
  router.get('/api/public/health', healthCheck);

  return router;
};

/**
 * Example: Create resource with transaction safety
 */
export const createSensitiveResource = async (req, res) => {
  try {
    const tenantId = getTenantId(req);

    // ✅ Use executeTenantTransaction for atomic operations
    const result = await executeTenantTransaction(
      req,
      async (tx, tenantId) => {
        // 1. Create main resource
        const resource = await tx.resources.create({
          data: {
            name: req.body.name,
            tenantId: tenantId, // ✅ Auto-enforced
            appId: tenantId, // ✅ Auto-enforced
            config: req.body.config,
          },
        });

        // 2. Create related records
        const metadata = await tx.metadata.create({
          data: {
            resourceId: resource.id,
            tenantId: tenantId, // ✅ Consistent tenant context
            config: req.body.config,
          },
        });

        // 3. Audit log entry
        await tx.auditLog.create({
          data: {
            action: 'RESOURCE_CREATED',
            tenantId: tenantId, // ✅ Tenant context in audit
            userId: req.tenant?.userId,
            resourceId: resource.id,
          },
        });

        return { resource, metadata };
      },
      {
        timeout: 30000, // Longer timeout for complex operations
      }
    );

    res.json({
      success: true,
      data: result,
      tenantId, // Response includes tenant context
    });
  } catch (error) {
    console.error('Failed to create resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create resource',
      error: error.message,
    });
  }
};

// ============================================================================
// EXAMPLE 2: Update with Tenant Access Validation
// ============================================================================

export const updateSensitiveResource = async (req, res) => {
  try {
    const resourceId = parseInt(req.params.id);
    const tenantId = getTenantId(req);

    // ✅ Use executeTenantTransaction
    const result = await executeTenantTransaction(req, async (tx, tenantId) => {
      // 1. Fetch resource
      const resource = await tx.resources.findUnique({
        where: { id: resourceId },
      });

      if (!resource) {
        throw new Error('Resource not found');
      }

      // 2. Validate tenant access
      if (!validateTenantAccess({ tenant: { id: tenantId } }, resource)) {
        throw new Error('Access denied: Resource belongs to different tenant');
      }

      // 3. Update resource
      const updated = await tx.resources.update({
        where: { id: resourceId },
        data: req.body,
      });

      // 4. Audit log
      await tx.auditLog.create({
        data: {
          action: 'RESOURCE_UPDATED',
          tenantId: tenantId,
          userId: req.tenant?.userId,
          resourceId: resourceId,
          changes: req.body,
        },
      });

      return updated;
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Failed to update resource:', error);
    const statusCode = error.message.includes('Access denied') ? 403 : 500;
    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================================================
// EXAMPLE 3: Query with Automatic Tenant Filtering
// ============================================================================

export const listResources = async (req, res) => {
  try {
    // ✅ Use buildTenantWhere for automatic tenant filtering
    const whereClause = buildTenantWhere(req, {
      status: req.query.status || 'ACTIVE',
      // Additional filters automatically include tenant context
    });

    const resources = await prisma.resources.findMany({
      where: whereClause,
      include: {
        metadata: true,
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(req.query.limit) || 50,
    });

    res.json({
      success: true,
      data: resources,
      count: resources.length,
    });
  } catch (error) {
    console.error('Failed to list resources:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch resources',
      error: error.message,
    });
  }
};

// ============================================================================
// EXAMPLE 4: Complex Multi-Table Transaction
// ============================================================================

export const createOrderWithPayment = async (req, res) => {
  try {
    const result = await executeTenantTransaction(req, async (tx, tenantId) => {
      // Atomic order creation with multiple related records
      const [order, invoice, notification] = await Promise.all([
        // 1. Create order
        tx.orders.create({
          data: {
            tenantId: tenantId,
            items: req.body.items,
            total: req.body.total,
            status: 'PENDING',
          },
        }),

        // 2. Create invoice
        tx.invoices.create({
          data: {
            tenantId: tenantId,
            orderId: null, // Will be updated below
            amount: req.body.total,
            status: 'GENERATED',
          },
        }),

        // 3. Send notification
        tx.notifications.create({
          data: {
            tenantId: tenantId,
            type: 'ORDER_CREATED',
            recipientId: req.tenant.userId,
            message: `Order created for tenant ${tenantId}`,
          },
        }),
      ]);

      // Update invoice with order ID
      await tx.invoices.update({
        where: { id: invoice.id },
        data: { orderId: order.id },
      });

      return { order, invoice, notification };
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Failed to create order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create order',
      error: error.message,
    });
  }
};

// ============================================================================
// EXAMPLE 5: Bulk Operations with Tenant Safety
// ============================================================================

export const bulkCreateItems = async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const items = req.body.items;

    const result = await executeTenantTransaction(req, async (tx, tenantId) => {
      // Batch create with automatic tenant enforcement
      const created = await tx.items.createMany({
        data: items.map(item => ({
          ...item,
          tenantId: tenantId, // ✅ Always included
          appId: tenantId, // ✅ Always included
        })),
        skipDuplicates: true,
      });

      // Update statistics atomically
      await tx.statistics.upsert({
        where: { tenantId },
        update: {
          itemCount: { increment: created.count },
          lastUpdated: new Date(),
        },
        create: {
          tenantId: tenantId,
          itemCount: created.count,
        },
      });

      return created;
    });

    res.json({
      success: true,
      data: {
        created: result.count,
        tenantId,
      },
    });
  } catch (error) {
    console.error('Bulk create failed:', error);
    res.status(500).json({
      success: false,
      message: 'Bulk operation failed',
      error: error.message,
    });
  }
};

// ============================================================================
// EXAMPLE 6: Route Registration Pattern
// ============================================================================

/**
 * Apply tenant context middleware to routes
 */
import express from 'express';

export const setupProtectedRoutes = () => {
  const router = express.Router();

  // ✅ Sensitive operations - require tenant context
  router.post('/create', requireTenantContext, createSensitiveResource);
  router.put('/:id', requireTenantContext, updateSensitiveResource);
  router.delete('/:id', requireTenantContext, deleteResource);

  // ✅ List operations - tenant filtered automatically
  router.get('/', listResources);
  router.get('/:id', getResource);

  // ⚠️ Public operations - no tenant context required
  router.get('/health', healthCheck);

  return router;
};

// ============================================================================
// HELPER: Health check (no tenant required)
// ============================================================================

export const healthCheck = (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
};

// ============================================================================
// HELPER: Delete with validation
// ============================================================================

export const deleteResource = async (req, res) => {
  try {
    const resourceId = parseInt(req.params.id);

    const result = await executeTenantTransaction(req, async (tx, tenantId) => {
      // Fetch and validate
      const resource = await tx.resources.findUnique({
        where: { id: resourceId },
      });

      if (!resource) {
        throw new Error('Resource not found');
      }

      if (!validateTenantAccess({ tenant: { id: tenantId } }, resource)) {
        throw new Error('Access denied');
      }

      // Delete
      await tx.resources.delete({
        where: { id: resourceId },
      });

      // Audit
      await tx.auditLog.create({
        data: {
          action: 'RESOURCE_DELETED',
          tenantId: tenantId,
          userId: req.tenant?.userId,
          resourceId: resourceId,
        },
      });

      return { deleted: true };
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const statusCode = error.message.includes('Access denied') ? 403 : 500;
    res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================================================
// SUMMARY OF PATTERNS
// ============================================================================

/**
 * ✅ SECURITY BEST PRACTICES:
 *
 * 1. Use requireTenantContext for sensitive endpoints
 *    - Prevents operations without proper tenant context
 *    - Returns 400 if tenant ID is missing
 *
 * 2. Use executeTenantTransaction for all multi-table operations
 *    - Automatic tenant ID enforcement
 *    - Atomic rollback on failure
 *    - Consistent tenant context across all operations
 *
 * 3. Use buildTenantWhere for all queries
 *    - Automatic tenant filtering
 *    - Prevents accidental cross-tenant data access
 *
 * 4. Validate tenant access before updates/deletes
 *    - Use validateTenantAccess helper
 *    - Throw 403 if tenant mismatch
 *
 * 5. Always include tenantId in audit logs
 *    - Compliance tracking
 *    - Security auditing
 */
