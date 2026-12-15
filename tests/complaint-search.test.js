'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const search = require('../lib/complaint-search');

const records = [
  { reference: 'CT-1', title: 'Large pothole near school', category: 'Roads', department: 'Roads', status: 'Submitted', priority: 'High', area: 'Ward 1' },
  { reference: 'CT-2', title: 'Garbage collection delay', category: 'Waste', department: 'Sanitation', status: 'Resolved', priority: 'Low', area: 'Ward 2' },
];

test('ranks matching complaint references and titles', () => {
  const result = search.searchComplaints(records, 'pothole school');
  assert.equal(result.items[0].complaint.reference, 'CT-1');
  assert.ok(result.items[0].score > 0);
});

test('applies structured filters and returns facets', () => {
  const result = search.searchComplaints(records, '', { filters: { status: 'Submitted' } });
  assert.equal(result.total, 1);
  assert.equal(result.facets.priority[0].value, 'High');
});

test('provides bounded suggestions for supported fields', () => {
  assert.deepEqual(search.searchSuggestions(records, 'war', 'area'), ['Ward 1', 'Ward 2']);
  assert.throws(() => search.searchSuggestions(records, 'CT', 'email'), /Unsupported/);
});

test('validates search pagination', () => {
  assert.throws(() => search.searchComplaints(records, 'road', { limit: 0 }), /pagination/);
});
