'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const feedback = require('../lib/feedback-analytics');

const complaints = [
  { id: '1', reference: 'CT-1', department: 'Roads', status: 'Resolved' },
  { id: '2', reference: 'CT-2', department: 'Water', status: 'Closed' },
  { id: '3', reference: 'CT-3', department: 'Roads', status: 'In Progress' },
];
const responses = [
  { complaintId: '1', rating: 5, submittedAt: '2026-01-01', followUpRequired: false },
  { complaintId: '2', rating: 2, submittedAt: '2026-01-02', followUpRequired: true },
];

test('calculates rating distribution and positive feedback rate', () => {
  const result = feedback.ratingSummary(responses);
  assert.equal(result.totalResponses, 2);
  assert.equal(result.averageRating, 3.5);
  assert.equal(result.positiveRate, 50);
});

test('measures feedback response rate only for completed complaints', () => {
  assert.equal(feedback.responseRate(complaints, responses).responseRate, 100);
});

test('groups department feedback and detects pending follow-ups', () => {
  const result = feedback.feedbackInsights(responses, complaints, { start: '2026-01-01', end: '2026-01-03' });
  assert.equal(result.followUp.pendingCount, 1);
  assert.equal(result.byDepartment.length, 2);
  assert.equal(result.trend.length, 3);
});
