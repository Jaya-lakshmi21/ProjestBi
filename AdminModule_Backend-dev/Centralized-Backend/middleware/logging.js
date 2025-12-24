import morgan from 'morgan';
import { appLogger, getTenantLogger } from '../utils/logger.js';

// Extract tenantId from request (header, query, params, or context middleware)
function resolveTenantId(req) {
  return (
    req.tenantId ||
    req.tenant?.id ||
    req.headers['x-tenant-id'] ||
    req.query.tenantId ||
    req.params.tenantId ||
    'unknown'
  );
}

// Morgan token for tenant
morgan.token('tenant', req => String(resolveTenantId(req)));

// Morgan token for user (if available)
morgan.token('user', req => {
  const u = req.user?.username || req.user?.userId || req.user?.id;
  return u ? String(u) : '-';
});

// Create a per-tenant stream
function makeTenantStream() {
  return {
    write: (message, req) => {
      // message is a string from morgan; req not passed directly, so we fallback by parsing prefix
      // We rely on custom format to include tenant at the start and pass req via closure (below)
      appLogger.info(message.trim());
    },
  };
}

// Request logger using Morgan, format includes tenant/user identifiers
export const requestLogger = morgan(
  ':method :url :status :res[content-length] - :response-time ms tenant=:tenant user=:user',
  {
    stream: makeTenantStream(),
  }
);

// A variant that logs to tenant-specific file too (using a custom function)
export function tenantAwareRequestLogger() {
  // Use morgan in "combined"-like custom format
  return morgan(
    ':remote-addr :method :url :status :res[content-length] - :response-time ms tenant=:tenant user=:user',
    {
      skip: (req) => {
        // Skip logging for health checks and frontend-logs endpoint
        const skipPaths = ['/api/health', '/favicon.ico', '/api/frontend-logs'];
        return skipPaths.some(path => req.originalUrl.includes(path));
      },
      stream: {
        write: line => {
          try {
            // Extract tenant id from the rendered line if present
            const match = line.match(/tenant=([^\s]+)/);
            const tenantId = match ? match[1] : 'unknown';
            const tenantLogger = getTenantLogger(tenantId);
            tenantLogger.info(line.trim(), { tenantId });
          } catch (e) {
            appLogger.error('Failed to write tenant log line', { error: e?.message });
          }
        },
      },
    }
  );
}

// Centralized error logging middleware (should be after all routes)
export function errorLogger(err, req, res, next) {
  const tenantId = resolveTenantId(req);
  const tenantLogger = getTenantLogger(tenantId);

  const payload = {
    method: req.method,
    url: req.originalUrl,
    status: err.status || 500,
    message: err.message,
    stack: err.stack,
    user: req.user?.username || req.user?.userId || null,
  };

  tenantLogger.error('Unhandled error', { tenantId, meta: payload });
  appLogger.error('Unhandled error', { tenantId, meta: payload });

  next(err);
}
