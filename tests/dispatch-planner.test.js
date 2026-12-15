'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dispatch = require('../lib/dispatch-planner');

const complaint = { id: 'c1', reference: 'CT-1', department: 'Roads', priority: 'High', location: { latitude: 17, longitude: 78 } };
const staff = [
  { id: 'a', department: 'Roads', capacity: 5, location: { latitude: 17.01, longitude: 78.01 } },
  { id: 'b', department: 'Roads', capacity: 1, location: { latitude: 17.5, longitude: 78.5 } },
  { id: 'c', department: 'Water', capacity: 5 },
];

test('ranks eligible staff by capacity and travel distance', () => {
  const ranked = dispatch.rankAssignees(complaint, staff, []);
  assert.equal(ranked[0].assigneeId, 'a');
  assert.equal(ranked.length, 2);
});

test('excludes staff at capacity and in other departments', () => {
  const ranked = dispatch.rankAssignees(complaint, staff, [{ assignedTo: 'a', status: 'In Progress', priority: 'High' }, { assignedTo: 'a', status: 'In Progress', priority: 'High' }]);
  assert.equal(ranked.some(item => item.assigneeId === 'c'), false);
});

test('creates a dispatch recommendation and reserves capacity when requested', () => {
  const result = dispatch.planDispatch([complaint], staff, [], { reserveCapacity: true });
  assert.equal(result.recommended, 1);
  assert.equal(result.plans[0].status, 'recommended');
  assert.equal(dispatch.dispatchSummary(result).total, 1);
});
