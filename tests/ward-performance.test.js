'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const wards = require('../lib/ward-performance');

const complaints = [
  { id: '1', ward: 'Ward 1', status: 'Resolved', slaStatus: 'on-time', priority: 'High', affectedPeople: 10 },
  { id: '2', ward: 'Ward 1', status: 'Submitted', slaStatus: 'overdue', priority: 'High', affectedPeople: 5 },
  { id: '3', ward: 'Ward 2', status: 'Submitted', slaStatus: 'overdue', priority: 'Low', affectedPeople: 2 },
];

test('aggregates resolution and overdue rates by ward', () => {
  const report = wards.buildWardReport(complaints, { now: '2026-01-01' });
  const ward = report.wards.find(item => item.ward === 'Ward 1');
  assert.equal(ward.total, 2);
  assert.equal(ward.resolutionRate, 50);
  assert.equal(ward.overdue, 1);
});

test('ranks wards needing attention and best performance', () => {
  const report = wards.buildWardReport(complaints);
  assert.equal(report.needsAttention[0].ward, 'Ward 2');
  assert.equal(report.bestPerforming[0].ward, 'Ward 1');
});

test('compares ward metrics between reporting periods', () => {
  const result = wards.compareWardPeriods(
    [{ ward: 'Ward 1', resolutionRate: 80, overdue: 2 }],
    [{ ward: 'Ward 1', resolutionRate: 60, overdue: 4 }],
  );
  assert.equal(result[0].resolutionRateChange, 20);
  assert.equal(result[0].previousOverdue, 4);
});
