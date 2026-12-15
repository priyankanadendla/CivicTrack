'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const audit = require('../lib/audit-query');

const events = [
  { event: { action: 'created', actor: 'citizen-1', entityId: 'CT-1', timestamp: '2026-01-01T00:00:00Z' } },
  { event: { action: 'updated', actor: 'staff-1', entityId: 'CT-1', timestamp: '2026-01-01T01:00:00Z' } },
  { event: { action: 'resolved', actor: 'staff-1', entityId: 'CT-2', timestamp: '2026-01-03T00:00:00Z' } },
];

test('filters audit events by actor, action and entity', () => {
  const result = audit.queryAuditEvents(events, { actor: 'STAFF-1', entityId: 'CT-1' });
  assert.equal(result.total, 1);
  assert.equal(result.items[0].event.action, 'updated');
});

test('supports date ranges, search and pagination', () => {
  const result = audit.queryAuditEvents(events, {
    from: '2026-01-01', to: '2026-01-02', search: 'citizen', limit: 1, offset: 0,
  });
  assert.equal(result.total, 1);
  assert.equal(result.items.length, 1);
});

test('summarizes activity by action, actor and complaint', () => {
  const summary = audit.summarizeAuditEvents(events);
  assert.equal(summary.totalEvents, 3);
  assert.equal(summary.byActor[0].key, 'staff-1');
  assert.equal(summary.firstEventAt, '2026-01-01T00:00:00.000Z');
});

test('detects long gaps in the event history', () => {
  const gaps = audit.detectAuditGaps(events, { maximumGapMs: 60 * 60 * 1000 });
  assert.equal(gaps.length, 1);
  assert.ok(gaps[0].durationMs > 60 * 60 * 1000);
});

test('rejects invalid query windows and pagination', () => {
  assert.throws(() => audit.queryAuditEvents(events, { from: '2026-02-01', to: '2026-01-01' }), /after/);
  assert.throws(() => audit.queryAuditEvents(events, { limit: 0 }), /between 1 and 1000/);
});
