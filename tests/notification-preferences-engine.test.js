'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const preferences = require('../lib/notification-preferences-engine');

test('normalizes default delivery preferences', () => {
  const result = preferences.normalizePreferences({});
  assert.equal(result.channels['in-app'], true);
  assert.equal(result.channels.email, false);
});

test('handles quiet hours that cross midnight', () => {
  const quietHours = { enabled: true, start: '22:00', end: '07:00' };
  assert.equal(preferences.isQuietTime('2026-01-01T23:00:00Z', quietHours), true);
  assert.equal(preferences.isQuietTime('2026-01-01T12:00:00Z', quietHours), false);
});

test('keeps transactional notifications available during quiet hours', () => {
  const plan = preferences.buildDeliveryPlan({
    channels: { email: true, 'in-app': true },
    quietHours: { enabled: true, start: '21:00', end: '07:00' },
  }, { category: 'security', transactional: true, email: 'user@example.test' }, { now: '2026-01-01T23:00:00Z' });
  assert.deepEqual(plan.channels, ['email', 'in-app']);
});

test('batches non-transactional digest notifications by recipient', () => {
  assert.equal(preferences.shouldBatch({ category: 'reminder' }, { digestEnabled: true }), true);
  assert.equal(preferences.shouldBatch({ category: 'security', transactional: true }, { digestEnabled: true }), false);
  assert.equal(preferences.groupDigest([{ recipientId: 'a' }, { recipientId: 'a' }, { recipientId: 'b' }]).length, 2);
});
