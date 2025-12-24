# Complete Tenant Management Documentation

## Overview

Complete guide for tenant context middleware, registration API, and multi-tenant architecture. This covers authentication, tenant isolation, and registration flows.

## Features

- **Secure tenant extraction** from JWT tokens and trusted headers
- **Request-level tenant context** attached to all requests
- **Utility functions** for easy access to tenant information
- **Tenant-aware transaction helpers** for Prisma
- **Automatic tenant filtering** in queries
- **JWT expiry handling** with refresh token support

## Installation

The middleware is already integrated into `server.js` and applied globally to all routes.

```javascript
// In server.js
import { tenantContext } from './middleware/tenantContext.js';

// Applied globally before routes
app.use(tenantContext);
```

## Tenant ID Sources (Secure - Priority Order)

**Security Note**: Only secure sources are used. Client-controlled sources (query/body) have been removed for security.

1. **JWT Token (appId)** - Valid (not expired) JWT token with `appId` field
2. **Header (x-tenant-id)** - Trusted header `x-tenant-id`

**Expired tokens**: Rejected with 401 error and `requiresRefresh: true` to trigger refresh flow.

## Request Object Structure

After the middleware runs, `req.tenant` contains:

```javascript
{
  id: "tenant-identifier",           // Primary tenant ID
  identifier: "tenant-identifier",    // Alias for id
  appId: "app-id",                    // Application ID (same as tenant)
  locationId: 123,                    // User's location ID
  userId: 456,                        // User ID
  username: "john.doe",                // Username
  accessLevel: "ADMIN",                // User access level
  // Optional metadata if tenant metadata is fetched
  metadata: { ... }
}
```

## Usage in Controllers

### Basic Usage

```javascript
import { getTenantId, getTenantAppId, getLocationId } from '../utils/tenantUtils.js';

export const someController = async (req, res) => {
  // Get tenant ID
  const tenantId = getTenantId(req);

  // Get app ID (same as tenant in most cases)
  const appId = getTenantAppId(req);

  // Get location ID
  const locationId = getLocationId(req);

  // Your logic here
  console.log(`Processing request for tenant: ${tenantId}`);

  // Use tenant context in queries
  const result = await prisma.someModel.findMany({
    where: {
      tenantId: tenantId,
      // ... other filters
    },
  });

  res.json(result);
};
```

### Requiring Tenant Context

For endpoints that MUST have a tenant context:

```javascript
import { requireTenantContext } from '../middleware/tenantContext.js';

// In your route definition
router.get('/some-route', requireTenantContext, yourController);

// Returns 400 error if tenant ID is missing
```

### Building Tenant-Aware Queries

```javascript
import { buildTenantFilter } from '../utils/tenantUtils.js';

export const listItems = async (req, res) => {
  // Build tenant-aware filter
  const whereClause = buildTenantFilter(req, {
    status: 'ACTIVE',
    // Add your filters here
  });

  const items = await prisma.items.findMany({
    where: whereClause,
  });

  res.json(items);
};
```

### Logging with Tenant Context

```javascript
import { getContextForLogging } from '../utils/tenantUtils.js';

export const someController = async (req, res) => {
  const context = getContextForLogging(req);

  console.log('Request context:', {
    tenantId: context.tenantId,
    userId: context.userId,
    method: context.method,
    path: context.path,
  });

  // Your logic here
};
```

### Validating Tenant Access

```javascript
import { validateTenantAccess } from '../utils/tenantUtils.js';

export const getResource = async (req, res) => {
  const resource = await prisma.resources.findUnique({
    where: { id: parseInt(req.params.id) },
  });

  if (!validateTenantAccess(req, resource)) {
    return res.status(403).json({
      error: 'Access denied for this resource',
    });
  }

  res.json(resource);
};
```

### Checking Admin Access

```javascript
import { isAdminOrElevated } from '../utils/tenantUtils.js';

export const adminController = async (req, res) => {
  if (!isAdminOrElevated(req)) {
    return res.status(403).json({
      error: 'Admin access required',
    });
  }

  // Admin logic here
};
```

## Utility Functions Reference

### `getTenantId(req)`

Returns the tenant identifier from request context.

```javascript
const tenantId = getTenantId(req); // Returns string or null
```

### `getTenantAppId(req)`

Returns the app/tenant ID from request context.

```javascript
const appId = getTenantAppId(req); // Returns string or null
```

### `getUserId(req)`

Returns the user ID from request context.

```javascript
const userId = getUserId(req); // Returns number or null
```

### `getLocationId(req)`

Returns the location ID from request context.

```javascript
const locationId = getLocationId(req); // Returns number or null
```

### `hasTenantContext(req)`

Checks if the request has tenant context.

```javascript
if (hasTenantContext(req)) {
  // Tenant context is available
}
```

### `getTenantContext(req)`

Returns the complete tenant context object.

```javascript
const context = getTenantContext(req);
// Returns: { id, identifier, appId, locationId, userId, ... }
```

### `buildTenantFilter(req, additionalFilters)`

Builds a Prisma where clause with tenant filtering.

```javascript
const whereClause = buildTenantFilter(req, {
  status: 'ACTIVE',
  // ... other filters
});
```

### `getContextForLogging(req)`

Extracts tenant and user info for logging purposes.

```javascript
const logData = getContextForLogging(req);
// Returns comprehensive context for logging
```

### `validateTenantAccess(req, resource)`

Validates if user has access to a tenant's resource.

```javascript
const hasAccess = validateTenantAccess(req, resource);
// Returns true if user can access the resource
```

### `isAdminOrElevated(req)`

Checks if user is admin or has elevated access.

```javascript
if (isAdminOrElevated(req)) {
  // User has admin or elevated privileges
}
```

## CORS Configuration

The middleware requires the `x-tenant-id` header to be allowed in CORS:

```javascript
allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-tenant-id'];
```

## Example: Service with Tenant Context

```javascript
// services/itemService.js
import prisma from '../config/prisma.js';
import { getTenantId, buildTenantFilter } from '../utils/tenantUtils.js';

export const getItemsByTenant = async req => {
  const tenantId = getTenantId(req);

  if (!tenantId) {
    throw new Error('Tenant context required');
  }

  // Build query with tenant filter
  const whereClause = buildTenantFilter(req, {
    isActive: true,
  });

  return await prisma.items.findMany({
    where: whereClause,
    include: {
      // your relations
    },
  });
};

// controller
import { getItemsByTenant } from '../services/itemService.js';

export const listItems = async (req, res) => {
  try {
    const items = await getItemsByTenant(req);
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
```

## Prisma Transactions with Tenant Context

Use `executeTenantTransaction` to ensure tenant context in all database operations:

```javascript
import { executeTenantTransaction } from '../utils/tenantUtils.js';

export const createOrder = async (req, res) => {
  try {
    const result = await executeTenantTransaction(req, async (tx, tenantId) => {
      // 1. Create order
      const order = await tx.orders.create({
        data: {
          items: req.body.items,
          tenantId, // ✅ Auto-enforced
        },
      });

      // 2. Create invoice
      const invoice = await tx.invoices.create({
        data: {
          orderId: order.id,
          tenantId, // ✅ Consistent tenant context
        },
      });

      return { order, invoice };
    });

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
```

**Key Benefits:**

- ✅ Automatic tenant ID enforcement in all operations
- ✅ Atomic rollback on any failure
- ✅ Consistent tenant context across all tables
- ✅ Prevents cross-tenant data leakage

## JWT Expiry and Refresh Flow

**How it works:**

1. Access token expires (15-60 minutes)
2. `jwt.verify()` throws `TokenExpiredError`
3. Middleware rejects the request with 401
4. Client calls `/api/auth/refresh` with refresh token
5. Server validates refresh token and issues new access token
6. Client retries original request

**Implementation:**

```javascript
// Middleware automatically handles expiry
// In your routes:
import { requireTenantContext } from '../middleware/tenantContext.js';

router.post('/api/sensitive', requireTenantContext, yourController);
// ↑ This ensures tenant context exists and is valid
```

**Client-side refresh pattern:**

```javascript
try {
  const response = await fetch('/api/resource', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (response.status === 401 && response.data?.requiresRefresh) {
    // Token expired - refresh it
    const { accessToken: newToken } = await refreshToken();

    // Retry with new token
    return fetch('/api/resource', {
      headers: { Authorization: `Bearer ${newToken}` },
    });
  }

  return response;
} catch (error) {
  // Handle error
}
```

## Best Practices

1. **Always validate tenant context** for sensitive operations
2. **Use `requireTenantContext` middleware** for endpoints that must have tenant isolation
3. **Use `executeTenantTransaction`** for all multi-table database operations
4. **Use `buildTenantWhere`** for automatic tenant filtering in queries
5. **Include tenant ID in logs** for debugging and auditing
6. **Never trust client-provided tenant IDs** without verification against JWT
7. **Handle token expiry** gracefully with refresh flow

## Testing

```javascript
// Example test with mock request
const mockReq = {
  user: {
    appId: 'test-tenant-123',
    userId: 1,
    locationId: 100,
  },
  headers: {},
};

// Apply middleware
await tenantContext(mockReq, {}, () => {
  console.log(mockReq.tenant); // Contains tenant context
});
```

## Troubleshooting

### No tenant ID found

- Ensure JWT token contains `appId` field
- Check that JWT_SECRET is set in environment variables
- Verify x-tenant-id header is allowed in CORS

### Tenant context is null

- Check that middleware is applied before routes
- Verify user authentication is successful
- Check middleware order in server.js

### Access denied errors

- Verify tenant ID matches between user and resource
- Check if `validateTenantAccess` is correctly implemented
- Ensure JWT token is properly signed and not expired

---

## Tenant Status Management & Soft-Deletion

### PUT /api/tenants/:appId

Update tenant details including status.

**Request Body:**

```json
{
  "name": "Updated Corp Name",
  "phone": "+1987654321",
  "status": "INACTIVE",
  "settings": {
    "currency": "EUR"
  }
}
```

**Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "appId": "app_abc123_def456",
    "name": "Updated Corp Name",
    "status": "INACTIVE",
    "updatedAt": "2024-01-15T11:00:00.000Z"
  },
  "message": "Tenant updated successfully"
}
```

---

### PATCH /api/tenants/:appId/toggle-status

Toggle tenant status between ACTIVE and INACTIVE.

**Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "appId": "app_abc123_def456",
    "name": "Acme Corporation",
    "subdomain": "acme-corporation",
    "email": "contact@acme.com",
    "status": "INACTIVE",
    "previousStatus": "ACTIVE",
    "newStatus": "INACTIVE",
    "updatedAt": "2024-01-15T11:00:00.000Z"
  },
  "message": "Tenant deactivated successfully"
}
```

### PATCH /api/tenants/:appId/activate

Activate a tenant (sets status to ACTIVE).

**Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "appId": "app_abc123_def456",
    "name": "Acme Corporation",
    "status": "ACTIVE",
    "updatedAt": "2024-01-15T11:00:00.000Z"
  },
  "message": "Tenant activated successfully"
}
```

**Error if already active (400):**

```json
{
  "success": false,
  "code": "ALREADY_ACTIVE",
  "message": "Tenant is already active"
}
```

### PATCH /api/tenants/:appId/deactivate

Deactivate a tenant (sets status to INACTIVE).

**Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "appId": "app_abc123_def456",
    "name": "Acme Corporation",
    "status": "INACTIVE",
    "updatedAt": "2024-01-15T11:00:00.000Z"
  },
  "message": "Tenant deactivated successfully"
}
```

**Error if already inactive (400):**

```json
{
  "success": false,
  "code": "ALREADY_INACTIVE",
  "message": "Tenant is already inactive"
}
```

---

## Tenant Registration API

### POST /api/tenants

Register a new tenant/organization with admin user.

**Request Body:**

```json
{
  "name": "Acme Corporation",
  "email": "contact@acme.com",
  "phone": "+1234567890",
  "settings": {
    "currency": "USD",
    "timezone": "America/New_York"
  },
  "admin": {
    "firstName": "John",
    "lastName": "Doe",
    "username": "johndoe",
    "password": "SecurePassword123!",
    "adminEmail": "john@acme.com"
  }
}
```

**Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "organization": {
      "id": 1,
      "appId": "app_abc123_def456",
      "name": "Acme Corporation",
      "subdomain": "acme-corporation"
    },
    "admin": {
      "id": 101,
      "username": "johndoe",
      "accessLevel": "ADMIN"
    },
    "auth": {
      "accessToken": "eyJhbGc...",
      "refreshToken": "eyJhbGc...",
      "expiresIn": "15m",
      "refreshExpiresIn": "7d"
    },
    "subdomain": {
      "value": "acme-corporation",
      "url": "http://localhost:3000/acme-corporation"
    }
  }
}
```

### Database Setup

```bash
# Apply schema changes
npx prisma db push

# Or use migrations
npx prisma migrate dev --name add_organizations_table
```

### What Gets Created

- ✅ Organization with unique `appId`
- ✅ Admin user with hashed password
- ✅ JWT tokens (access + refresh)
- ✅ Refresh token stored in database
- ✅ Default tenant configuration

### Quick Start

1. **Start server**

   ```bash
   npm start
   ```

2. **Register tenant** (Postman)

   ```
   POST http://localhost:4826/api/tenants
   Body: { "name": "...", "admin": {...} }
   ```

3. **Use tokens**
   ```
   Authorization: Bearer {accessToken}
   ```

---

## Database Seeding

### Run Seed Script

```bash
npm run seed
```

**What gets seeded:**

- ✅ 5 Default roles (SUPER_ADMIN, ADMIN, MANAGER, OPERATOR, VIEWER)
- ✅ 7 Location types (COUNTRY, STATE, DISTRICT, SUB_DISTRICT, CIRCLE, DIVISION, SUBSTATION)

**Output:**

```
🚀 Starting database seeding...
🌱 Seeding default roles...
  ✅ Role: SUPER_ADMIN
  ✅ Role: ADMIN
  ✅ Role: MANAGER
  ✅ Role: OPERATOR
  ✅ Role: VIEWER
🌱 Seeding default location types...
  ✅ Location Type: COUNTRY (Level 0)
  ...
✅ Database seeding completed successfully!
```

**Note:** `npm run seed` is idempotent - safe to run multiple times.

### Auto-Seeding on Tenant Create

When registering a tenant via `POST /api/tenants`, these configs are **automatically** created:

- `tenant.setup.complete` - Setup metadata
- `billing.enabled` - Billing configuration
- `notifications.enabled` - Notification settings
- `security.settings` - Security policies
- `ui.theme` - UI preferences

**No manual setup needed!** 🎉

---

## Summary

This documentation covers:

- ✅ Tenant context middleware usage
- ✅ JWT expiry and refresh flows
- ✅ Prisma transaction patterns
- ✅ Tenant registration API with auto-config seeding
- ✅ Status management (activate/deactivate/soft-delete)
- ✅ Database seeding (`npm run seed`)
- ✅ Security best practices
- ✅ Complete API reference

**All in one comprehensive guide.**
