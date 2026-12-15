'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const quality = require('../lib/data-quality-engine');

const valid = { reference: 'CT-1', title: 'Road damage', description: 'Large pothole', category: 'Roads', department: 'Roads', status: 'Submitted', createdAt: '2026-01-01' };

test('validates required fields, status, timestamps and coordinates', () => {
  assert.equal(quality.validateComplaintRecord(valid).valid, true);
  assert.equal(quality.validateComplaintRecord({ ...valid, status: 'Unknown' }).valid, false);
  assert.equal(quality.validateComplaintRecord({ ...valid, location: { latitude: 100, longitude: 0 } }).valid, false);
});

test('finds duplicate references after normalization', () => {
  const result = quality.findDuplicateReferences([valid, { ...valid, id: '2', reference: 'ct 1' }]);
  assert.equal(result.length, 1);
  assert.equal(result[0].records.length, 2);
});

test('profiles completeness, invalid rows and common data issues', () => {
  const profile = quality.profileDataset([valid, { reference: 'CT-2' }]);
  assert.equal(profile.totalRecords, 2);
  assert.equal(profile.invalidRecords, 1);
  assert.ok(profile.averageCompleteness < 100);
  assert.ok(quality.qualityGrade(profile).score >= 0);
});

test('creates actionable remediation steps', () => {
  const profile = quality.profileDataset([{ reference: 'CT-2' }]);
  assert.ok(quality.remediationPlan(profile).length > 0);
});
