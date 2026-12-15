'use strict';

const REQUIRED_FIELDS = Object.freeze(['reference', 'title', 'description', 'category', 'department', 'status', 'createdAt']);
const VALID_STATUSES = new Set(['Submitted', 'Acknowledged', 'In Progress', 'On Hold', 'Resolved', 'Rejected', 'Reopened', 'Closed']);
const VALID_PRIORITIES = new Set(['Low', 'Medium', 'High']);

function isBlank(value) {
  return value === null || value === undefined || (typeof value === 'string' && !value.trim());
}

function normalized(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function validateComplaintRecord(record, options = {}) {
  const errors = [];
  const warnings = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return { valid: false, errors: ['Record must be an object.'], warnings };
  for (const field of options.requiredFields || REQUIRED_FIELDS) {
    if (isBlank(record[field])) errors.push(`Missing required field: ${field}.`);
  }
  if (record.status && !VALID_STATUSES.has(record.status)) errors.push('Complaint status is not recognized.');
  if (record.priority && !VALID_PRIORITIES.has(record.priority)) warnings.push('Complaint priority is not recognized.');
  if (record.createdAt && Number.isNaN(new Date(record.createdAt).getTime())) errors.push('createdAt is not a valid timestamp.');
  if (record.resolvedAt && Number.isNaN(new Date(record.resolvedAt).getTime())) errors.push('resolvedAt is not a valid timestamp.');
  if (record.createdAt && record.resolvedAt && new Date(record.resolvedAt) < new Date(record.createdAt)) {
    errors.push('resolvedAt cannot be earlier than createdAt.');
  }
  if (record.location) {
    const { latitude, longitude } = record.location;
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      errors.push('Location coordinates are outside valid ranges.');
    }
  }
  if (record.status === 'Resolved' && !record.resolvedAt) warnings.push('Resolved complaint has no resolvedAt timestamp.');
  if (String(record.description || '').length > 5000) warnings.push('Description exceeds the recommended length.');
  return { valid: errors.length === 0, errors, warnings };
}

function findDuplicateReferences(records) {
  const references = new Map();
  for (const record of records) {
    const key = normalized(record.reference);
    if (!key) continue;
    if (!references.has(key)) references.set(key, []);
    references.get(key).push(record.id || record.reference);
  }
  return [...references.entries()].filter(([, ids]) => ids.length > 1)
    .map(([reference, ids]) => ({ reference, records: ids }));
}

function completeness(record, fields = REQUIRED_FIELDS) {
  if (!record || typeof record !== 'object') return 0;
  const present = fields.filter(field => !isBlank(record[field])).length;
  return fields.length ? Number((present / fields.length * 100).toFixed(2)) : 100;
}

function profileDataset(records, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array.');
  const validation = records.map((record, index) => ({ index, record, ...validateComplaintRecord(record, options) }));
  const invalid = validation.filter(item => !item.valid);
  const warnings = validation.filter(item => item.warnings.length);
  const scores = records.map(record => completeness(record, options.requiredFields || REQUIRED_FIELDS));
  const averageCompleteness = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : 100;
  const issueCounts = new Map();
  for (const item of validation) for (const error of item.errors) issueCounts.set(error, (issueCounts.get(error) || 0) + 1);
  return {
    totalRecords: records.length,
    validRecords: records.length - invalid.length,
    invalidRecords: invalid.length,
    warningRecords: warnings.length,
    averageCompleteness: Number(averageCompleteness.toFixed(2)),
    duplicateReferences: findDuplicateReferences(records),
    mostCommonIssues: [...issueCounts.entries()].map(([issue, count]) => ({ issue, count })).sort((a, b) => b.count - a.count),
    invalidIndexes: invalid.map(item => item.index),
    warningIndexes: warnings.map(item => item.index),
  };
}

function qualityGrade(profile) {
  if (!profile || !Number.isFinite(profile.averageCompleteness)) throw new TypeError('A dataset profile is required.');
  const validity = profile.totalRecords ? profile.validRecords / profile.totalRecords * 100 : 100;
  const duplicatePenalty = profile.duplicateReferences.length * 2;
  const score = Math.max(0, Math.min(100, profile.averageCompleteness * 0.6 + validity * 0.4 - duplicatePenalty));
  return { score: Number(score.toFixed(2)), grade: score >= 95 ? 'A' : score >= 85 ? 'B' : score >= 70 ? 'C' : score >= 50 ? 'D' : 'F' };
}

function remediationPlan(profile) {
  if (!profile) throw new TypeError('A dataset profile is required.');
  return profile.mostCommonIssues.map(item => ({
    issue: item.issue,
    affectedRecords: item.count,
    action: item.issue.startsWith('Missing required field:')
      ? 'Request or recover the missing field before publishing reports.'
      : 'Review the affected records and correct the source data.',
  }));
}

module.exports = {
  REQUIRED_FIELDS, VALID_STATUSES, VALID_PRIORITIES, isBlank, normalized,
  validateComplaintRecord, findDuplicateReferences, completeness,
  profileDataset, qualityGrade, remediationPlan,
};
