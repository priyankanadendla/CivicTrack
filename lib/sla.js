'use strict';
const DEFAULT_SLA_HOURS = Object.freeze({ High: 24, Medium: 72, Low: 120 });
function getSlaStatus(complaint, now = Date.now(), policies = DEFAULT_SLA_HOURS) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('complaint is required');
  const hours = policies[complaint.priority];
  if (!Number.isFinite(hours) || hours <= 0) throw new RangeError('No valid SLA policy for complaint priority');
  const created = Date.parse(complaint.createdAt);
  if (!Number.isFinite(created)) throw new TypeError('createdAt must be a valid date');
  const dueAt = created + hours * 60 * 60 * 1000;
  const closed = ['Resolved', 'Rejected'].includes(complaint.status);
  const remainingMs = dueAt - Number(now);
  const status = closed ? 'closed' : remainingMs <= 0 ? 'breached' : remainingMs <= hours * 60 * 60 * 1000 * 0.2 ? 'at-risk' : 'on-track';
  return { status, dueAt: new Date(dueAt).toISOString(), remainingMs: closed ? null : remainingMs };
}
module.exports = { DEFAULT_SLA_HOURS, getSlaStatus };
