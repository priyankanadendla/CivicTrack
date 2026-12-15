'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const visits = require('../lib/field-visit-planner');

const staff = [
  { id: 'officer-a', department: 'Roads' },
  { id: 'officer-b', department: 'Roads' },
  { id: 'officer-c', department: 'Water' },
];

test('detects overlapping reservations for the same officer', () => {
  const reservations = [{ assigneeId: 'officer-a', startAt: '2026-01-01T10:00:00Z', endAt: '2026-01-01T11:00:00Z' }];
  assert.equal(visits.isAvailable('officer-a', { startAt: '2026-01-01T10:30:00Z', endAt: '2026-01-01T11:30:00Z' }, reservations), false);
  assert.equal(visits.isAvailable('officer-a', { startAt: '2026-01-01T11:00:00Z', endAt: '2026-01-01T12:00:00Z' }, reservations), true);
});

test('allocates visits to the least-loaded matching department officer', () => {
  const result = visits.allocateVisit({ department: 'Roads', startAt: '2026-01-01T10:00:00Z' }, staff, [
    { assigneeId: 'officer-a', startAt: '2026-01-01T10:00:00Z', endAt: '2026-01-01T11:00:00Z' },
  ]);
  assert.equal(result.allocated, true);
  assert.equal(result.assigneeId, 'officer-b');
});

test('reschedules a visit and returns the previous slot', () => {
  const result = visits.rescheduleVisit({ id: 'v1', department: 'Roads', startAt: '2026-01-01T10:00:00Z' }, '2026-01-01T12:00:00Z', staff, []);
  assert.equal(result.rescheduled, true);
  assert.equal(result.previousStartAt, '2026-01-01T10:00:00Z');
});

test('returns a sorted assignee calendar and rejects invalid slots', () => {
  assert.throws(() => visits.validateSlot({ assigneeId: 'a', startAt: '2026-01-01', endAt: '2025-01-01' }), /after start/);
  assert.equal(visits.calendarForAssignee('a', []).length, 0);
});
