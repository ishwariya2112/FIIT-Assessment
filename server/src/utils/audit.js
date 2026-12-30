import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({
  actorId = null,
  action,
  targetType,
  targetId = '',
  before = null,
  after = null,
  reason = '',
  req = null,
}) {
  try {
    await AuditLog.create({
      actorId,
      action,
      targetType,
      targetId: String(targetId || ''),
      before,
      after,
      reason,
      ip: req ? req.ip || req.headers['x-forwarded-for'] || '' : '',
      timestamp: new Date(),
    });
  } catch (err) {
    // Audit logging should not crash the primary request if non-critical,
    // though in production this should be monitored.
    console.error('AuditLog error:', err.message);
  }
}
