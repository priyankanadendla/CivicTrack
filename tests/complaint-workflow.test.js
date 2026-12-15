'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const workflow = require('../lib/complaint-workflow');

test('exposes allowed transitions and rejects invalid lifecycle changes', () => {
  assert.deepEqual(workflow.allowedTransitions('Submitted'), ['Acknowledged', 'In Progress', 'Rejected']);
  assert.equal(workflow.canTransition('Resolved', 'Reopened'), true);
  assert.equal(workflow.canTransition('Closed', 'In Progress'), false);
  assert.throws(() => workflow.allowedTransitions('Unknown'), /Unknown complaint status/);
});

test('records actor, timestamp and notes on each transition', () => {
  const first = workflow.transitionComplaint({ id: 'c1', status: 'Submitted' }, 'Acknowledged', 'operator-1', { now: '2026-01-01T10:00:00Z' });
  const second = workflow.transitionComplaint(first, 'In Progress', 'operator-2', { now: '2026-01-01T11:00:00Z', note: 'Crew assigned' });
  assert.equal(second.statusHistory.length, 2);
  assert.equal(second.statusHistory[1].note, 'Crew assigned');
  assert.equal(workflow.assertLifecycleIntegrity(second).valid, true);
});

test('requires meaningful reopen reasons and tracks reopening', () => {
  const resolved = { status: 'Resolved', statusHistory: [] };
  assert.throws(() => workflow.transitionComplaint(resolved, 'Reopened', 'citizen', { reopenReason: 'bad' }), /eight characters/);
  const reopened = workflow.transitionComplaint(resolved, 'Reopened', 'citizen', { reopenReason: 'Issue remains unresolved', now: '2026-01-02' });
  assert.equal(reopened.resolvedAt, null);
  assert.equal(workflow.summarizeLifecycle(reopened).reopenCount, 1);
});

test('calculates active time while excluding on-hold periods', () => {
  const result = workflow.calculateActiveDuration([
    { from: 'In Progress', to: 'On Hold', at: '2026-01-01T02:00:00Z' },
    { from: 'On Hold', to: 'In Progress', at: '2026-01-01T05:00:00Z' },
  ], { startAt: '2026-01-01T00:00:00Z', endAt: '2026-01-01T06:00:00Z' });
  assert.equal(result.activeHours, 3);
});

test('detects a mismatch between current state and history', () => {
  const result = workflow.assertLifecycleIntegrity({
    status: 'Resolved',
    statusHistory: [{ from: 'Submitted', to: 'In Progress', actor: 'staff', at: '2026-01-01' }],
  });
  assert.equal(result.valid, false);
});
