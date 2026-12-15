'use strict';

const IMMUTABLE_FIELDS = new Set(['id', 'reference', 'createdAt', 'created_at']);
const TERMINAL_STATUSES = new Set(['Resolved', 'Rejected', 'Closed']);

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function uniqueBy(items, selector) {
  const seen = new Set();
  return items.filter(item => {
    const key = selector(item);
    if (key === null || key === undefined || key === '') return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function chooseCanonical(primary, secondary, options = {}) {
  if (!primary || !secondary || primary.id === secondary.id) throw new TypeError('Two distinct complaints are required.');
  if (TERMINAL_STATUSES.has(primary.status) && !TERMINAL_STATUSES.has(secondary.status)) {
    return options.preferOpen ? primary : secondary;
  }
  if (TERMINAL_STATUSES.has(secondary.status) && !TERMINAL_STATUSES.has(primary.status)) {
    return options.preferOpen ? secondary : primary;
  }
  const createdA = new Date(primary.createdAt || primary.created_at || 0).getTime();
  const createdB = new Date(secondary.createdAt || secondary.created_at || 0).getTime();
  return createdA <= createdB ? primary : secondary;
}

function mergeText(primary, secondary, field, options = {}) {
  const left = String(primary[field] || '').trim();
  const right = String(secondary[field] || '').trim();
  if (!left) return right;
  if (!right || left.toLowerCase() === right.toLowerCase()) return left;
  const maximum = options.maximumTextLength || 5000;
  return [left, right].filter(Boolean).join('\n\n--- merged report ---\n\n').slice(0, maximum);
}

function mergeComplaintRecords(primary, secondary, options = {}) {
  if (!primary || !secondary || primary.id === secondary.id) throw new TypeError('Two distinct complaint records are required.');
  const canonical = options.canonical || chooseCanonical(primary, secondary, options);
  const other = canonical.id === primary.id ? secondary : primary;
  const merged = { ...clone(canonical) };
  for (const field of Object.keys(other)) {
    if (IMMUTABLE_FIELDS.has(field) || field === 'status') continue;
    if (field === 'title' || field === 'description') {
      merged[field] = mergeText(merged, other, field, options);
    } else if (Array.isArray(merged[field]) || Array.isArray(other[field])) {
      merged[field] = uniqueBy([...(merged[field] || []), ...(other[field] || [])], item => item.id || item.sha256 || item.reference || JSON.stringify(item));
    } else if ((merged[field] === null || merged[field] === undefined || merged[field] === '') && other[field] !== undefined) {
      merged[field] = clone(other[field]);
    }
  }
  merged.statusHistory = uniqueBy(
    [...(canonical.statusHistory || []), ...(other.statusHistory || [])]
      .sort((a, b) => new Date(a.at) - new Date(b.at)),
    event => `${event.at}|${event.from}|${event.to}|${event.actor}`,
  );
  merged.feedback = uniqueBy([...(canonical.feedback || []), ...(other.feedback || [])], item => item.id || item.submittedAt);
  merged.mergedFrom = uniqueBy([...(canonical.mergedFrom || []), other.id, ...(other.mergedFrom || [])], value => value);
  merged.updatedAt = options.now ? new Date(options.now).toISOString() : new Date().toISOString();
  merged.mergeMetadata = {
    mergedRecordId: other.id,
    mergedBy: options.actor || 'system',
    mergedAt: merged.updatedAt,
    reason: String(options.reason || 'Duplicate complaint consolidation').slice(0, 500),
  };
  return merged;
}

function planComplaintMerge(primary, secondary, options = {}) {
  if (!primary || !secondary) throw new TypeError('Both complaints are required.');
  const canonical = options.canonical || chooseCanonical(primary, secondary, options);
  const merged = mergeComplaintRecords(primary, secondary, { ...options, canonical });
  const conflicts = [];
  for (const field of ['category', 'department', 'area']) {
    if (primary[field] && secondary[field] && primary[field] !== secondary[field]) {
      conflicts.push({ field, values: [primary[field], secondary[field]], selected: merged[field] });
    }
  }
  return {
    canonicalId: canonical.id,
    absorbedId: canonical.id === primary.id ? secondary.id : primary.id,
    conflicts,
    merged,
    requiresReview: conflicts.length > 0 || (TERMINAL_STATUSES.has(primary.status) !== TERMINAL_STATUSES.has(secondary.status)),
  };
}

function validateMergeApproval(plan, approval = {}) {
  if (!plan || !plan.merged) throw new TypeError('A merge plan is required.');
  if (!approval.actor || !String(approval.actor).trim()) throw new TypeError('An approving actor is required.');
  if (String(approval.reason || '').trim().length < 8) throw new RangeError('Merge approval reason must contain at least eight characters.');
  if (plan.requiresReview && approval.reviewed !== true) throw new Error('This merge plan requires explicit conflict review.');
  return { approved: true, actor: String(approval.actor).trim(), reason: String(approval.reason).trim(), approvedAt: new Date().toISOString() };
}

module.exports = { IMMUTABLE_FIELDS, TERMINAL_STATUSES, uniqueBy, chooseCanonical, mergeText, mergeComplaintRecords, planComplaintMerge, validateMergeApproval };
