'use strict';

const DEFAULT_CLASSIFICATION = Object.freeze({
  public: ['reference', 'title', 'category', 'area', 'status', 'priority', 'createdAt', 'updatedAt'],
  internal: ['department', 'assignedTo', 'statusHistory', 'slaDueAt'],
  personal: ['citizen', 'email', 'phone', 'citizenId', 'address'],
  sensitive: ['description', 'attachments', 'location', 'feedback', 'auditEvents'],
});

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeRole(role) {
  const normalized = String(role || '').trim().toLowerCase();
  if (!['public', 'citizen', 'staff', 'manager', 'auditor', 'admin'].includes(normalized)) {
    throw new TypeError('Unknown privacy access role.');
  }
  return normalized;
}

function fieldClassifications(configuration = DEFAULT_CLASSIFICATION) {
  const index = new Map();
  for (const [classification, fields] of Object.entries(configuration)) {
    if (!Array.isArray(fields)) throw new TypeError(`Fields for ${classification} must be an array.`);
    for (const field of fields) {
      if (index.has(field)) throw new Error(`Field ${field} has multiple classifications.`);
      index.set(field, classification);
    }
  }
  return index;
}

function canReadField(roleInput, classification, context = {}) {
  const role = normalizeRole(roleInput);
  if (role === 'admin' || role === 'auditor') return true;
  if (classification === 'public') return true;
  if (role === 'manager') return ['internal', 'personal'].includes(classification);
  if (role === 'staff') return classification === 'internal'
    || (classification === 'personal' && context.assignedToViewer === true);
  if (role === 'citizen') return context.ownsRecord === true && classification !== 'sensitive';
  return false;
}

function projectRecord(record, role, context = {}, configuration = DEFAULT_CLASSIFICATION) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('A record object is required.');
  }
  const classifications = fieldClassifications(configuration);
  const output = {};
  for (const [field, value] of Object.entries(record)) {
    const classification = classifications.get(field) || 'sensitive';
    if (canReadField(role, classification, context)) output[field] = clone(value);
  }
  return output;
}

function redactRecord(record, fields = []) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('A record object is required.');
  const result = clone(record);
  for (const field of fields) {
    if (Object.hasOwn(result, field)) result[field] = '[REDACTED]';
  }
  return result;
}

function retentionDeadline(createdAt, retentionDays) {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) throw new TypeError('createdAt must be a valid date.');
  if (!Number.isInteger(retentionDays) || retentionDays < 1) throw new RangeError('retentionDays must be a positive integer.');
  created.setUTCDate(created.getUTCDate() + retentionDays);
  return created;
}

function retentionDecision(record, policy, now = new Date()) {
  if (!record || !policy) throw new TypeError('Record and retention policy are required.');
  const current = new Date(now);
  if (Number.isNaN(current.getTime())) throw new TypeError('now must be a valid date.');
  const anchor = record.closedAt || record.resolvedAt || record.createdAt;
  if (!anchor) return { eligible: false, reason: 'No retention anchor is available.', deadline: null };
  const deadline = retentionDeadline(anchor, policy.retentionDays);
  const legalHold = record.legalHold === true || policy.legalHold === true;
  if (legalHold) return { eligible: false, reason: 'Record is protected by a legal hold.', deadline: deadline.toISOString() };
  if (record.status && !['Resolved', 'Rejected', 'Closed'].includes(record.status)) {
    return { eligible: false, reason: 'Open records are retained until closure.', deadline: deadline.toISOString() };
  }
  return {
    eligible: current >= deadline,
    reason: current >= deadline ? 'Retention period has elapsed.' : 'Retention period has not elapsed.',
    deadline: deadline.toISOString(),
  };
}

function planRetention(records, policy, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array.');
  const now = options.now || new Date();
  return records.map(record => ({
    id: record.id,
    reference: record.reference,
    ...retentionDecision(record, policy, now),
  }));
}

function applyDataMinimization(record, options = {}) {
  const result = clone(record);
  const fields = options.removeFields || [];
  for (const field of fields) delete result[field];
  if (options.maskContact === true) {
    if (result.email) result.email = String(result.email).replace(/^(.).+(@.+)$/, '$1***$2');
    if (result.phone) result.phone = String(result.phone).replace(/\d(?=\d{4})/g, '*');
  }
  if (options.roundLocationDecimals !== undefined && result.location) {
    const decimals = options.roundLocationDecimals;
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 6) throw new RangeError('Location precision must be between zero and six decimals.');
    const factor = 10 ** decimals;
    result.location = {
      latitude: Math.round(result.location.latitude * factor) / factor,
      longitude: Math.round(result.location.longitude * factor) / factor,
    };
  }
  return result;
}

function consentSnapshot(consents = []) {
  if (!Array.isArray(consents)) throw new TypeError('consents must be an array.');
  const latest = new Map();
  for (const consent of consents) {
    if (!consent || !consent.purpose || !consent.at) continue;
    const at = new Date(consent.at);
    if (Number.isNaN(at.getTime())) continue;
    const previous = latest.get(consent.purpose);
    if (!previous || at > previous.at) latest.set(consent.purpose, { ...consent, at });
  }
  return Object.fromEntries([...latest.entries()].map(([purpose, value]) => [purpose, {
    granted: value.granted === true,
    updatedAt: value.at.toISOString(),
    source: value.source || 'unspecified',
  }]));
}

module.exports = {
  DEFAULT_CLASSIFICATION, normalizeRole, fieldClassifications, canReadField,
  projectRecord, redactRecord, retentionDeadline, retentionDecision,
  planRetention, applyDataMinimization, consentSnapshot,
};
