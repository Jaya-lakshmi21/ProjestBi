import express from 'express';
import prisma from '../config/prisma.js';

const router = express.Router();

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  const needsQuotes = /[",\n]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function toCsv(rows) {
  const headers = ['id', 'user_id', 'action', 'entity', 'timestamp'];
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        csvEscape(r.id),
        csvEscape(r.user_id),
        csvEscape(r.action),
        csvEscape(r.entity),
        csvEscape(r.timestamp?.toISOString?.() || r.timestamp),
      ].join(',')
    );
  }
  return lines.join('\n');
}

/**
 * @swagger
 * /api/audit-logs/export.csv:
 *   get:
 *     summary: Export audit logs to CSV
 *     description: Export audit logs to CSV format with optional filtering
 *     tags: [Audit Logs]
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (YYYY-MM-DD)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (YYYY-MM-DD)
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *           enum: [CREATE, UPDATE, DELETE, READ]
 *         description: Filter by action type
 *       - in: query
 *         name: entity
 *         schema:
 *           type: string
 *         description: Filter by entity type (e.g., users, consumers)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 1000
 *           maximum: 10000
 *         description: Maximum number of records to export
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *         description: Offset for pagination
 *     responses:
 *       200:
 *         description: CSV file downloaded
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *               format: binary
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CanonicalError'
 */
// GET /api/audit-logs/export.csv?from=...&to=...&action=CREATE&entity=users&limit=1000
router.get('/export.csv', async (req, res) => {
  try {
    const { from, to, action, entity, limit, offset } = req.query;

    const where = {};
    if (action && typeof action === 'string') where.action = action;
    if (entity && typeof entity === 'string') where.entity = entity;
    if (from || to) {
      where.timestamp = {};
      if (from) where.timestamp.gte = new Date(from);
      if (to) where.timestamp.lte = new Date(to);
    }

    const take = Math.min(parseInt(limit || '1000', 10), 10000);
    const skip = Math.max(parseInt(offset || '0', 10), 0);

    const rows = await prisma.audit_logs.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take,
      skip,
      select: { id: true, user_id: true, action: true, entity: true, timestamp: true },
    });

    const csv = toCsv(rows);
    const filename = `audit_logs_${Date.now()}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.status(200).send(csv);
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: 'Failed to export audit logs', error: error?.message });
  }
});

export default router;
