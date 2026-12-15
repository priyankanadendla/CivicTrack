'use strict';

const { validateComplaintRecord, normalized } = require('./data-quality-engine');

const FIELD_ALIASES = Object.freeze({
  complaint_id: 'reference',
  complaint_reference: 'reference',
  subject: 'title',
  details: 'description',
  issue_type: 'category',
  assigned_department: 'department',
  created_at: 'createdAt',
  resolved_at: 'resolvedAt',
});

function normalizeHeader(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function normalizeRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new TypeError('Import row must be an object.');
  const output = {};
  for (const [rawKey, value] of Object.entries(row)) {
    const key = normalizeHeader(rawKey);
    const field = FIELD_ALIASES[key] || key;
    if (Object.hasOwn(output, field) && output[field] !== value) throw new Error(`Conflicting import columns map to ${field}.`);
    output[field] = typeof value === 'string' ? value.trim() : value;
  }
  return output;
}

function normalizeStatus(value) {
  const key = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  const statuses = new Map([
    ['new', 'Submitted'], ['submitted', 'Submitted'], ['acknowledged', 'Acknowledged'],
    ['in progress', 'In Progress'], ['on hold', 'On Hold'], ['resolved', 'Resolved'],
    ['closed', 'Closed'], ['rejected', 'Rejected'], ['reopened', 'Reopened'],
  ]);
  return statuses.get(key) || value;
}

function normalizePriority(value) {
  const key = String(value || '').trim().toLowerCase();
  return ({ low: 'Low', normal: 'Medium', medium: 'Medium', high: 'High', urgent: 'High' })[key] || value;
}

function normalizeComplaintRow(row) {
  const result = normalizeRow(row);
  if (result.status) result.status = normalizeStatus(result.status);
  if (result.priority) result.priority = normalizePriority(result.priority);
  if (result.reference) result.reference = String(result.reference).toUpperCase();
  return result;
}

function buildExistingIndex(existing) {
  const references = new Map();
  for (const record of existing) {
    const key = normalized(record.reference);
    if (key) references.set(key, record.id || record.reference);
  }
  return references;
}

function previewImport(rows, existing = [], options = {}) {
  if (!Array.isArray(rows) || !Array.isArray(existing)) throw new TypeError('rows and existing records must be arrays.');
  const maximumRows = options.maximumRows || 5000;
  if (rows.length > maximumRows) throw new RangeError(`Import is limited to ${maximumRows} rows.`);
  const existingIndex = buildExistingIndex(existing);
  const seen = new Set();
  const accepted = [];
  const rejected = [];
  const duplicates = [];
  rows.forEach((raw, index) => {
    let record;
    try {
      record = normalizeComplaintRow(raw);
      const validation = validateComplaintRecord(record, options.validation || {});
      if (!validation.valid) {
        rejected.push({ row: index + 1, errors: validation.errors, warnings: validation.warnings });
        return;
      }
      const key = normalized(record.reference);
      if (key && existingIndex.has(key)) {
        duplicates.push({ row: index + 1, reference: record.reference, existingId: existingIndex.get(key), source: 'repository' });
        return;
      }
      if (key && seen.has(key)) {
        duplicates.push({ row: index + 1, reference: record.reference, source: 'import-batch' });
        return;
      }
      if (key) seen.add(key);
      accepted.push({ row: index + 1, record, warnings: validation.warnings });
    } catch (error) {
      rejected.push({ row: index + 1, errors: [error.message], warnings: [] });
    }
  });
  return {
    totalRows: rows.length,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    duplicateCount: duplicates.length,
    accepted,
    rejected,
    duplicates,
    canCommit: rejected.length === 0 && duplicates.length === 0,
  };
}

function summarizeImport(preview) {
  if (!preview || !Array.isArray(preview.accepted)) throw new TypeError('A valid import preview is required.');
  return {
    totalRows: preview.totalRows,
    acceptedCount: preview.acceptedCount,
    rejectedCount: preview.rejectedCount,
    duplicateCount: preview.duplicateCount,
    warningCount: preview.accepted.filter(item => item.warnings.length).length,
    canCommit: preview.canCommit,
  };
}

module.exports = {
  FIELD_ALIASES, normalizeHeader, normalizeRow, normalizeStatus, normalizePriority,
  normalizeComplaintRow, buildExistingIndex, previewImport, summarizeImport,
};
