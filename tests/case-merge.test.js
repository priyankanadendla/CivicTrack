'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const merge = require('../lib/case-merge');

const primary = { id: '1', reference: 'CT-1', status: 'In Progress', title: 'Pothole', category: 'Roads', department: 'Roads', createdAt: '2026-01-01', statusHistory: [{ at: '2026-01-01', from: 'Submitted', to: 'In Progress', actor: 'staff' }], attachments: [{ id: 'a1' }] };
const secondary = { id: '2', reference: 'CT-2', status: 'Submitted', title: 'Pothole near school', category: 'Roads', department: 'Roads', createdAt: '2026-01-02', statusHistory: [{ at: '2026-01-02', from: 'Submitted', to: 'Acknowledged', actor: 'staff2' }], attachments: [{ id: 'a2' }] };

test('chooses a canonical complaint and merges evidence and history', () => {
  const result = merge.planComplaintMerge(primary, secondary, { now: '2026-01-03', actor: 'admin' });
  assert.equal(result.canonicalId, '1');
  assert.equal(result.merged.attachments.length, 2);
  assert.equal(result.merged.statusHistory.length, 2);
  assert.equal(result.merged.mergedFrom.includes('2'), true);
});

test('flags conflicting routing metadata for review', () => {
  const result = merge.planComplaintMerge(primary, { ...secondary, department: 'Sanitation' });
  assert.equal(result.requiresReview, true);
  assert.equal(result.conflicts[0].field, 'department');
});

test('does not mutate original complaint records', () => {
  const before = JSON.stringify(primary);
  merge.mergeComplaintRecords(primary, secondary);
  assert.equal(JSON.stringify(primary), before);
});

test('requires approval reason and conflict review', () => {
  const plan = merge.planComplaintMerge(primary, { ...secondary, category: 'Water' });
  assert.throws(() => merge.validateMergeApproval(plan, { actor: 'admin', reason: 'merge now' }), /review/);
  assert.equal(merge.validateMergeApproval(plan, { actor: 'admin', reason: 'Reviewed duplicate evidence', reviewed: true }).approved, true);
});
