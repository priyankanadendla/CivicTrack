'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const report = require('../lib/reporting-engine');

const records = [
  { id: '1', status: 'Resolved', priority: 'High', category: 'Roads', department: 'Roads', createdAt: '2026-01-01T09:00:00Z', resolvedAt: '2026-01-01T13:00:00Z' },
  { id: '2', status: 'Submitted', priority: 'Low', category: 'Waste', department: 'Sanitation', createdAt: '2026-01-02T09:00:00Z' },
  { id: '3', status: 'Resolved', priority: 'Medium', category: 'Roads', department: 'Roads', createdAt: '2026-01-03T09:00:00Z', resolvedAt: '2026-01-03T15:00:00Z' },
];

test('filters complaints by period, department, status and search text', () => {
  assert.equal(report.filterComplaints(records, { start: '2026-01-01', end: '2026-01-03', departments: ['Roads'] }).length, 1);
  assert.equal(report.filterComplaints(records, { start: '2026-01-01', end: '2026-01-03', search: 'sanitation' }).length, 1);
});

test('calculates median, percentile and resolution performance', () => {
  assert.equal(report.median([1, 3, 2]), 2);
  assert.equal(report.percentile([1, 2, 3, 4], 0.5), 2.5);
  const metrics = report.resolutionMetrics(records);
  assert.equal(metrics.total, 3);
  assert.equal(metrics.resolved, 2);
  assert.equal(metrics.medianResolutionHours, 5);
});

test('builds daily trends and department summaries', () => {
  const result = report.buildOperationsReport(records, { start: '2026-01-01', end: '2026-01-03', now: '2026-01-04' });
  assert.equal(result.trend.length, 3);
  assert.equal(result.trend[0].submitted, 1);
  assert.equal(result.byDepartment[0].department, 'Roads');
});

test('exports spreadsheet-safe CSV with escaped values', () => {
  const csv = report.reportToCsv({
    metrics: { total: 1, resolutionRate: 100, medianResolutionHours: 1 },
    byDepartment: [{ department: 'Roads, East', total: 1, resolutionRate: 100, medianResolutionHours: 1 }],
    byStatus: [], byPriority: [],
  });
  assert.match(csv, /"Roads, East"/);
  assert.match(csv, /resolution_rate/);
});

test('rejects reversed date ranges and invalid percentiles', () => {
  assert.throws(() => report.dateRange({ start: '2026-02-01', end: '2026-01-01' }), /after/);
  assert.throws(() => report.percentile([1, 2], 2), /between 0 and 1/);
});
