'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const evidence = require('../lib/evidence-manifest');

test('sanitizes filenames and validates supported upload metadata', () => {
  assert.equal(evidence.safeEvidenceName('../../street photo.png'), 'street_photo.png');
  const result = evidence.validateEvidenceMetadata({ filename: 'photo.png', mimeType: 'image/png', sizeBytes: 3 });
  assert.equal(result.valid, true);
  assert.equal(evidence.validateEvidenceMetadata({ filename: 'x.exe', mimeType: 'application/x-msdownload', sizeBytes: 3 }).valid, false);
});

test('creates and verifies a content-bound evidence entry', () => {
  const content = Buffer.from('abc');
  const entry = evidence.createEvidenceEntry({
    filename: 'photo.png', mimeType: 'image/png', sizeBytes: content.length,
  }, content, { uploadedBy: 'citizen-1', now: '2026-01-01T00:00:00Z' });
  assert.equal(evidence.verifyEvidenceEntry(entry, content).valid, true);
  assert.equal(evidence.verifyEvidenceEntry(entry, Buffer.from('abd')).valid, false);
});

test('rejects declared size and digest mismatches', () => {
  assert.throws(() => evidence.createEvidenceEntry({
    filename: 'x.png', mimeType: 'image/png', sizeBytes: 9,
  }, Buffer.from('abc')), /length/);
  assert.throws(() => evidence.createEvidenceEntry({
    filename: 'x.png', mimeType: 'image/png', sizeBytes: 3, sha256: '0'.repeat(64),
  }, Buffer.from('abc')), /digest/);
});

test('builds a deterministic manifest and detects tampering', () => {
  const content = Buffer.from('proof');
  const entry = evidence.createEvidenceEntry({ filename: 'proof.txt', mimeType: 'text/plain', sizeBytes: content.length }, content);
  const manifest = evidence.buildEvidenceManifest([entry], { complaintReference: 'CT-1', now: '2026-01-01' });
  assert.equal(evidence.verifyEvidenceManifest(manifest).valid, true);
  const changed = { ...manifest, totalBytes: 0 };
  assert.equal(evidence.verifyEvidenceManifest(changed).valid, false);
});
