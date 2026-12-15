'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const importer = require('../lib/import-preview');

const row = {
  complaint_id: 'ct-101', subject: 'Road damage', details: 'Pothole near school',
  issue_type: 'Roads', assigned_department: 'Roads', status: 'new', priority: 'urgent',
  created_at: '2026-01-01',
};

test('normalizes aliases, status and priority from external spreadsheets', () => {
  const result = importer.normalizeComplaintRow(row);
  assert.equal(result.reference, 'CT-101');
  assert.equal(result.status, 'Submitted');
  assert.equal(result.priority, 'High');
});

test('previews accepted, invalid and duplicate rows without mutating source', () => {
  const original = JSON.stringify(row);
  const preview = importer.previewImport([row, row, { subject: 'missing required fields' }]);
  assert.equal(preview.acceptedCount, 1);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.rejectedCount, 1);
  assert.equal(JSON.stringify(row), original);
});

test('detects references already present in the civic system', () => {
  const preview = importer.previewImport([row], [{ id: 'existing', reference: 'CT-101' }]);
  assert.equal(preview.duplicates[0].source, 'repository');
  assert.equal(preview.canCommit, false);
});

test('enforces batch size limits', () => {
  assert.throws(() => importer.previewImport([row, row], [], { maximumRows: 1 }), /limited to 1/);
});
