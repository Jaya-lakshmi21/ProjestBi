import onFinished from 'on-finished';
import { getServices } from '../services/index.js';
import { appLogger } from '../utils/logger.js';

function getUserUuid(req) {
  const headerUid = req.headers?.['x-user-id'];
  if (typeof headerUid === 'string' && headerUid.length >= 36) return headerUid;
  // Fallback NIL UUID to satisfy DB constraint if caller doesn't provide one
  return '00000000-0000-0000-0000-000000000000';
}

function inferEntity(req) {
  const url = req.originalUrl || req.url || '';
  const path = url.split('?')[0];
  const parts = path.replace(/^\/+/, '').split('/');
  // try after api prefix
  const apiIndex = parts.indexOf('api');
  if (apiIndex >= 0 && parts.length > apiIndex + 1) return parts[apiIndex + 1];
  // otherwise baseUrl or first segment
  if (req.baseUrl) {
    const base = req.baseUrl.replace(/^\/+/, '');
    const segs = base.split('/').filter(Boolean);
    if (segs.length) return segs[segs.length - 1];
  }
  return parts.filter(Boolean)[0] || 'unknown';
}

function mapAction(method) {
  const m = String(method || '').toUpperCase();
  if (m === 'POST') return 'CREATE';
  if (m === 'PUT' || m === 'PATCH') return 'UPDATE';
  if (m === 'DELETE') return 'DELETE';
  return 'OTHER';
}

export function auditCriticalEvents() {
  const { prisma } = getServices();

  return function auditMiddleware(req, res, next) {
    // Intercept response payload to help infer entityId/details
    const originalJson = res.json.bind(res);
    res.json = function interceptedJson(payload) {
      try {
        res.locals.__responseBody = payload;
      } catch (_) {}
      return originalJson(payload);
    };

    onFinished(res, async () => {
      try {
        // Only for mutating successful requests
        const method = String(req.method || '').toUpperCase();
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return;
        if (res.statusCode >= 400) return;

        const action = mapAction(method);
        const entity = inferEntity(req);
        const userUuid = getUserUuid(req);

        await prisma.audit_logs.create({
          data: {
            user_id: userUuid,
            action,
            entity,
          },
        });
      } catch (error) {
        appLogger.error('Failed to write audit log', { error: error?.message });
      }
    });

    next();
  };
}
