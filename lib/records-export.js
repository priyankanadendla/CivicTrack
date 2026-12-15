'use strict';

const crypto = require('node:crypto');
const { projectRecord } = require('./privacy-governance');

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
}

function digest(value) {
  return crypto.createHash('sha256').update(stableStringify(value)).digest('hex');
}

function selectFields(record, fields) {
  if (!Array.isArray(fields) || !fields.length) return { ...record };
  return Object.fromEntries(fields.filter(field => Object.hasOwn(record, field)).map(field => [field, record[field]]));
}

function exportRecords(records, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('records must be an array.');
  const role = options.role || 'admin';
  const selected = records.map(record => {
    const projected = projectRecord(record, role, options.context || {});
    return selectFields(projected, options.fields);
  });
  if (options.sortBy) {
    const direction = options.direction === 'desc' ? -1 : 1;
    selected.sort((a, b) => String(a[options.sortBy] || '').localeCompare(String(b[options.sortBy] || '')) * direction);
  }
  const payload = {
    schemaVersion: 1,
    generatedAt: (options.now ? new Date(options.now) : new Date()).toISOString(),
    exportedBy: options.actor || 'system',
    recordCount: selected.length,
    filters: options.filters || {},
    records: selected,
  };
  return { ...payload, sha256: digest(payload) };
}

function verifyExport(snapshot) {
  if (!snapshot || snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.records)) {
    return { valid: false, reason: 'Unsupported export snapshot.' };
  }
  const { sha256, ...payload } = snapshot;
  if (payload.recordCount !== payload.records.length) return { valid: false, reason: 'Export record count mismatch.' };
  if (digest(payload) !== sha256) return { valid: false, reason: 'Export integrity hash mismatch.' };
  return { valid: true, recordCount: payload.recordCount, sha256 };
}

function toCsv(snapshot, options = {}) {
  if (!verifyExport(snapshot).valid) throw new Error('A valid export snapshot is required.');
  const fields = options.fields || [...new Set(snapshot.records.flatMap(record => Object.keys(record)))];
  const cell = value => {
    const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    const safe = /^[=+@\-]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [fields, ...snapshot.records.map(record => fields.map(field => record[field]))];
  return rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

function exportManifest(snapshot, options = {}) {
  const verification = verifyExport(snapshot);
  if (!verification.valid) throw new Error(verification.reason);
  return {
    schemaVersion: snapshot.schemaVersion,
    generatedAt: snapshot.generatedAt,
    exportedBy: snapshot.exportedBy,
    recordCount: snapshot.recordCount,
    sha256: snapshot.sha256,
    format: options.format || 'json',
    description: options.description || 'CivicTrack complaint data export',
  };
}

module.exports = { stableStringify, digest, selectFields, exportRecords, verifyExport, toCsv, exportManifest };
