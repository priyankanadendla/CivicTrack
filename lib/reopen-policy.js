'use strict';
function evaluateReopen({ status, resolvedAt, now = new Date(), windowDays = 7, hasOpenDuplicate = false }) {
  if (status !== 'Resolved') return { allowed: false, reason: 'only-resolved-complaints-can-be-reopened' };
  if (hasOpenDuplicate) return { allowed: false, reason: 'an-open-duplicate-already-exists' };
  if (!Number.isInteger(windowDays) || windowDays < 0) throw new RangeError('windowDays must be a non-negative integer.');
  const resolved = new Date(resolvedAt), current = new Date(now);
  if (Number.isNaN(resolved.getTime()) || Number.isNaN(current.getTime())) throw new TypeError('resolvedAt and now must be valid dates.');
  if (resolved > current) return { allowed: false, reason: 'resolution-date-is-in-the-future' };
  if (current - resolved > windowDays * 86400000) return { allowed: false, reason: 'reopening-window-expired' };
  return { allowed: true, reason: 'within-reopening-window' };
}
module.exports = { evaluateReopen };
