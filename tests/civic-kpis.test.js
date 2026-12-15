'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const kpis = require('../lib/civic-kpis');

const complaints = [
  { id: '1', status: 'Resolved', priority: 'High', createdAt: '2026-01-01T00:00:00Z', resolvedAt: '2026-01-01T02:00:00Z', slaDueAt: '2026-01-01T03:00:00Z', affectedPeople: 10 },
  { id: '2', status: 'Submitted', priority: 'Low', createdAt: '2026-01-01T00:00:00Z', slaDueAt: '2026-01-01T00:30:00Z', affectedPeople: 5 },
];

test('calculates complaint backlog age bands', () => {
  const result = kpis.calculateBacklog(complaints, '2026-01-02T01:00:00Z');
  assert.equal(result.openCount, 1);
  assert.equal(result.olderThan24Hours, 1);
});

test('calculates service level compliance and open breaches', () => {
  const result = kpis.calculateServiceLevel(complaints, { now: '2026-01-02T00:00:00Z' });
  assert.equal(result.completedCount, 1);
  assert.equal(result.metCount, 1);
  assert.equal(result.breachedOpenCount, 1);
});

test('builds a complete civic dashboard with citizen impact', () => {
  const result = kpis.buildCivicDashboard(complaints, [{ rating: 5 }], { now: '2026-01-02T00:00:00Z' });
  assert.equal(result.totalComplaints, 2);
  assert.equal(result.citizenImpact.estimatedPeopleAffected, 15);
  assert.equal(result.citizenImpact.positiveFeedbackRate, 1);
});
