'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const privacy = require('../lib/privacy-governance');

test('projects complaint fields according to role and ownership', () => {
  const record = { reference: 'CT-1', title: 'Pothole', citizen: 'Asha', phone: '1234567890', description: 'private detail' };
  assert.deepEqual(privacy.projectRecord(record, 'public'), { reference: 'CT-1', title: 'Pothole' });
  const owned = privacy.projectRecord(record, 'citizen', { ownsRecord: true });
  assert.equal(owned.citizen, 'Asha');
  assert.equal(Object.hasOwn(owned, 'description'), false);
});

test('rejects conflicting field classifications', () => {
  assert.throws(() => privacy.fieldClassifications({ public: ['name'], private: ['name'] }), /multiple classifications/);
});

test('computes retention eligibility and protects legal holds', () => {
  const record = { status: 'Resolved', resolvedAt: '2025-01-01T00:00:00Z' };
  assert.equal(privacy.retentionDecision(record, { retentionDays: 30 }, '2025-03-01').eligible, true);
  assert.equal(privacy.retentionDecision({ ...record, legalHold: true }, { retentionDays: 30 }, '2025-03-01').eligible, false);
  assert.equal(privacy.retentionDecision({ ...record, status: 'In Progress' }, { retentionDays: 30 }, '2025-03-01').eligible, false);
});

test('minimizes personal data and reduces location precision', () => {
  const result = privacy.applyDataMinimization({
    email: 'asha@example.test', phone: '9876543210',
    location: { latitude: 17.123456, longitude: 78.123456 },
  }, { maskContact: true, roundLocationDecimals: 2 });
  assert.equal(result.email, 'a***@example.test');
  assert.equal(result.location.latitude, 17.12);
});

test('keeps the latest consent decision for each purpose', () => {
  const snapshot = privacy.consentSnapshot([
    { purpose: 'notifications', granted: true, at: '2026-01-01' },
    { purpose: 'notifications', granted: false, at: '2026-02-01' },
  ]);
  assert.equal(snapshot.notifications.granted, false);
});
