'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const history = require('../lib/complaint-history');

const events = [
  { from: 'Submitted', to: 'Acknowledged', actor: 'citizen-desk', at: '2026-01-01T01:00:00Z' },
  { from: 'Acknowledged', to: 'In Progress', actor: 'officer-1', at: '2026-01-01T03:00:00Z' },
  { from: 'In Progress', to: 'Resolved', actor: 'officer-1', at: '2026-01-01T07:00:00Z' },
];

test('normalizes and chronologically sorts status events', () => {
  const result = history.normalizeHistory([events[2], events[0], events[1]]);
  assert.equal(result[0].to, 'Acknowledged');
  assert.equal(result[2].to, 'Resolved');
});

test('calculates time spent in each complaint status', () => {
  const result = history.timeInStatus(events, { startAt: '2026-01-01T00:00:00Z', endAt: '2026-01-01T08:00:00Z' });
  assert.equal(result.totals.Submitted, 60);
  assert.equal(result.totals.Acknowledged, 120);
  assert.equal(result.totals['In Progress'], 240);
  assert.equal(result.totals.Resolved, 60);
});

test('reconstructs complaint status at a historical point in time', () => {
  assert.equal(history.statusAt(events, '2026-01-01T04:00:00Z'), 'In Progress');
  assert.equal(history.statusAt(events, '2025-12-31T23:00:00Z'), 'Submitted');
});

test('summarizes timeline actors and rejects invalid timestamps', () => {
  assert.equal(history.historySummary(events).actorCount, 2);
  assert.throws(() => history.normalizeHistory([{ at: 'not-a-date' }]), /valid timestamp/);
});
