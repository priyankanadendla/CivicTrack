'use strict';

const crypto = require('node:crypto');
const path = require('node:path');

const MAX_EVIDENCE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'application/pdf',
  'text/plain', 'video/mp4',
]);

function normalizeMimeType(value) {
  return String(value || '').split(';')[0].trim().toLowerCase();
}

function safeEvidenceName(value) {
  const base = path.basename(String(value || '').replace(/\\/g, '/'));
  const safe = base.normalize('NFKC').replace(/[^\p{L}\p{N}._-]/gu, '_').slice(0, 120);
  if (!safe || safe === '.' || safe === '..') throw new TypeError('Evidence filename is invalid.');
  return safe;
}

function validateEvidenceMetadata(input, options = {}) {
  if (!input || typeof input !== 'object') throw new TypeError('Evidence metadata is required.');
  const maximumBytes = options.maximumBytes ?? MAX_EVIDENCE_BYTES;
  const mimeType = normalizeMimeType(input.mimeType);
  const sizeBytes = Number(input.sizeBytes);
  const errors = [];
  if (!ALLOWED_MIME_TYPES.has(mimeType)) errors.push('Unsupported evidence media type.');
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > maximumBytes) {
    errors.push(`Evidence size must be between 1 and ${maximumBytes} bytes.`);
  }
  let filename = '';
  try { filename = safeEvidenceName(input.filename); } catch (error) { errors.push(error.message); }
  if (input.sha256 && !/^[a-f0-9]{64}$/i.test(input.sha256)) errors.push('SHA-256 digest must contain 64 hexadecimal characters.');
  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      filename,
      mimeType,
      sizeBytes,
      sha256: input.sha256 ? String(input.sha256).toLowerCase() : null,
    },
  };
}

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function canonicalize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(',')}}`;
}

function createEvidenceEntry(metadata, content, options = {}) {
  const validation = validateEvidenceMetadata(metadata, options);
  if (!validation.valid) throw Object.assign(new Error(validation.errors.join(' ')), { code: 'INVALID_EVIDENCE' });
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content || '');
  if (buffer.length !== validation.normalized.sizeBytes) {
    throw new RangeError('Evidence content length does not match declared size.');
  }
  const digest = sha256(buffer);
  if (validation.normalized.sha256 && validation.normalized.sha256 !== digest) {
    throw Object.assign(new Error('Evidence digest does not match uploaded content.'), { code: 'EVIDENCE_HASH_MISMATCH' });
  }
  const now = options.now ? new Date(options.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new TypeError('A valid manifest timestamp is required.');
  const entry = {
    filename: validation.normalized.filename,
    mimeType: validation.normalized.mimeType,
    sizeBytes: buffer.length,
    sha256: digest,
    capturedAt: options.capturedAt ? new Date(options.capturedAt).toISOString() : null,
    uploadedAt: now.toISOString(),
    uploadedBy: options.uploadedBy || 'system',
    source: options.source || 'citizen-upload',
  };
  return { ...entry, entryHash: sha256(canonicalize(entry)) };
}

function verifyEvidenceEntry(entry, content) {
  if (!entry || typeof entry !== 'object') return { valid: false, reason: 'Evidence entry is missing.' };
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content || '');
  if (buffer.length !== entry.sizeBytes) return { valid: false, reason: 'Evidence size mismatch.' };
  const actualDigest = sha256(buffer);
  if (actualDigest !== entry.sha256) return { valid: false, reason: 'Evidence content digest mismatch.' };
  const { entryHash, ...payload } = entry;
  if (sha256(canonicalize(payload)) !== entryHash) return { valid: false, reason: 'Evidence manifest hash mismatch.' };
  return { valid: true, digest: actualDigest };
}

function buildEvidenceManifest(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError('Evidence entries must be an array.');
  const sorted = entries.slice().sort((a, b) => a.sha256.localeCompare(b.sha256));
  const manifest = {
    version: 1,
    complaintReference: options.complaintReference || null,
    generatedAt: (options.now ? new Date(options.now) : new Date()).toISOString(),
    evidenceCount: sorted.length,
    totalBytes: sorted.reduce((sum, item) => sum + item.sizeBytes, 0),
    entries: sorted,
  };
  return { ...manifest, manifestHash: sha256(canonicalize(manifest)) };
}

function verifyEvidenceManifest(manifest) {
  if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.entries)) {
    return { valid: false, reason: 'Unsupported or malformed evidence manifest.' };
  }
  const { manifestHash, ...payload } = manifest;
  if (sha256(canonicalize(payload)) !== manifestHash) return { valid: false, reason: 'Manifest hash mismatch.' };
  const totalBytes = manifest.entries.reduce((sum, item) => sum + Number(item.sizeBytes || 0), 0);
  if (totalBytes !== manifest.totalBytes || manifest.entries.length !== manifest.evidenceCount) {
    return { valid: false, reason: 'Manifest totals do not match its entries.' };
  }
  return { valid: true, evidenceCount: manifest.evidenceCount, totalBytes };
}

module.exports = {
  MAX_EVIDENCE_BYTES, ALLOWED_MIME_TYPES, normalizeMimeType, safeEvidenceName,
  validateEvidenceMetadata, sha256, canonicalize, createEvidenceEntry,
  verifyEvidenceEntry, buildEvidenceManifest, verifyEvidenceManifest,
};
