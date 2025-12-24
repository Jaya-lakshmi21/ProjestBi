# Config Management Module

A comprehensive configuration management system with Redis caching for the Centralized Backend.

## Features

- ✅ PostgreSQL database storage
- ✅ Redis caching layer with automatic cache-first reads
- ✅ Multi-tenant support
- ✅ Version control for configurations
- ✅ Automatic cache invalidation
- ✅ CRUD operations
- ✅ Pagination support
- ✅ Standardized error handling

## Setup Instructions

### 1. Database Setup

```bash
# Generate Prisma client
cd Centralized-Backend
npx prisma generate

# Push schema to database
npx prisma db push

# Or run migrations
npx prisma migrate dev --name add_configs_table
```

### 2. Redis Setup

Install Redis (if not already installed):

**Windows:**

```bash
# Using Chocolatey
choco install redis-64

# Or download from https://redis.io/download
```

**Linux/Mac:**

```bash
# Ubuntu/Debian
sudo apt-get install redis-server

# Mac (using Homebrew)
brew install redis

# Start Redis
redis-server
```

### 3. Environment Variables

Add to your `.env` file:

```env
# Redis Connection
REDIS_URL=redis://localhost:6379

# Or if Redis is password protected
REDIS_URL=redis://:password@localhost:6379
```

### 4. Install Dependencies

```bash
npm install redis
```

## API Endpoints

Base URL: `/api/configs`

### 1. Create Configuration

```http
POST /api/configs
Content-Type: application/json

{
  "configKey": "app.theme",
  "configValue": "dark",
  "tenantId": "tenant-123",
  "version": 1
}
```

**Response:**

```json
{
  "status": "success",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "traceId": "uuid",
  "message": "Configuration created successfully",
  "data": {
    "id": 1,
    "configKey": "app.theme",
    "configValue": "dark",
    "tenantId": "tenant-123",
    "version": 1,
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### 2. Get Configuration

```http
GET /api/configs/:tenantId/:configKey?version=1
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "configKey": "app.theme",
    "configValue": "dark",
    "tenantId": "tenant-123",
    "version": 1,
    "cached": true
  }
}
```

### 3. Update Configuration

```http
PUT /api/configs/:tenantId/:configKey
Content-Type: application/json

{
  "configValue": "light",
  "version": 1
}
```

### 4. Delete Configuration

```http
DELETE /api/configs/:tenantId/:configKey?version=1
```

### 5. List All Configurations

```http
GET /api/configs/:tenantId?skip=0&take=100
```

### 6. Get All Versions

```http
GET /api/configs/:tenantId/:configKey/versions
```

### 7. Delete All Versions

```http
DELETE /api/configs/:tenantId/:configKey/all
```

## Redis Key Pattern

Configurations are cached in Redis using the following pattern:

```
tenant:{tenantId}:config:{configKey}:v{version}
```

**Example:**

```
tenant:tenant-123:config:app.theme:v1
```

## Cache Behavior

### Read Operations

1. Check Redis cache first
2. If not found in cache, query database
3. If found in database, store in cache for future requests
4. Return the configuration

### Write Operations

1. Write to database first
2. Then update/delete from cache
3. Ensure consistency between database and cache

### Cache TTL

- Default TTL: 1 hour (3600 seconds)
- Configurable per operation

## Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│ Config Routes   │  (HTTP endpoints)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Config         │  (Business logic)
│  Controller     │
└────────┬────────┘
         │
         ▼
┌───────────────────┐
│  Config Service   │  (Database operations)
└────────┬──────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐ ┌─────────┐
│ Prisma │ │  Redis  │
│   DB   │ │  Cache  │
└────────┘ └─────────┘
```

## Error Handling

All errors follow the canonical error format:

```json
{
  "status": "error",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "traceId": "uuid",
  "error": {
    "code": "ERROR_CODE",
    "message": "Error message",
    "hint": "Actionable hint for user"
  }
}
```

### Common Error Codes

- `BAD_REQUEST` (400) - Invalid request parameters
- `NOT_FOUND` (404) - Configuration not found
- `DUPLICATE_ENTRY` (409) - Configuration already exists
- `INTERNAL_SERVER_ERROR` (500) - Server error

## Testing

### Example: Create Config

```bash
curl -X POST http://localhost:4826/api/configs \
  -H "Content-Type: application/json" \
  -d '{
    "configKey": "app.theme",
    "configValue": "dark",
    "tenantId": "tenant-123"
  }'
```

### Example: Get Config

```bash
curl http://localhost:4826/api/configs/tenant-123/app.theme
```

### Example: Update Config

```bash
curl -X PUT http://localhost:4826/api/configs/tenant-123/app.theme \
  -H "Content-Type: application/json" \
  -d '{"configValue": "light"}'
```

## Code Structure

```
Centralized-Backend/
├── config/
│   └── redis.js                 # Redis client configuration
├── services/
│   ├── configCacheService.js    # Redis cache operations
│   └── configService.js         # Database operations
├── controllers/
│   └── configController.js      # HTTP request handling
├── routes/
│   └── configRoutes.js          # API routes
├── prisma/
│   └── schema.prisma            # Database schema (Configs model)
└── server.js                    # Server initialization
```

## Best Practices

1. **Use versioning** for configuration changes
2. **Cache-first reads** improve performance
3. **Write-through cache** ensures consistency
4. **Monitor Redis memory** usage
5. **Set appropriate TTL** based on update frequency
6. **Use tenant isolation** for multi-tenant applications
7. **Log cache hits/misses** for monitoring

## Monitoring

Monitor the following metrics:

- Cache hit rate
- Cache miss rate
- Redis memory usage
- Database query performance
- API response times

## Troubleshooting

### Redis Connection Issues

If Redis is not available, the system will continue to work without caching. Check:

1. Redis service is running
2. REDIS_URL is correctly configured
3. Network connectivity

### Cache Inconsistency

If database and cache are out of sync:

1. Use the "Delete All Versions" endpoint to clear cache
2. Or restart the Redis server
3. Or use the invalidateTenantCache function

## Support

For issues or questions, please contact the development team.
