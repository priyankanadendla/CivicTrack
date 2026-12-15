'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const matcher = require('../lib/duplicate-matcher');

test('normalizes Unicode text and removes common stop words', () => {
  assert.deepEqual(matcher.tokenize('The ROAD, near the PARK!'), ['road', 'park']);
  assert.equal(matcher.normalizeText('  WATER---Leak  '), 'water leak');
});

test('computes stable set similarity scores', () => {
  assert.equal(matcher.jaccardSimilarity(['road', 'damage'], ['road', 'damage']), 1);
  assert.equal(matcher.jaccardSimilarity(['road'], ['water']), 0);
  assert.ok(matcher.diceSimilarity(['road', 'damage'], ['road']) > 0);
});

test('scores nearby complaints using text, location and category', () => {
  const a = { title: 'Large pothole on main road', category: 'Roads', location: { latitude: 17, longitude: 78 } };
  const b = { title: 'Pothole on the main road', category: 'Roads', location: { latitude: 17.0001, longitude: 78.0001 } };
  const result = matcher.compareComplaints(a, b);
  assert.ok(result.score > 0.62);
  assert.equal(result.isPotentialDuplicate, true);
  assert.ok(result.reasons.length >= 2);
});

test('ranks only active duplicates and excludes the current complaint', () => {
  const complaint = { id: 'a', title: 'garbage overflowing near market', category: 'Waste', location: { latitude: 17, longitude: 78 } };
  const items = [
    { id: 'a', title: complaint.title, category: 'Waste', location: complaint.location },
    { id: 'b', title: 'garbage overflowing near market', category: 'Waste', location: complaint.location, status: 'Submitted' },
    { id: 'c', title: 'garbage overflowing near market', category: 'Waste', location: complaint.location, status: 'Resolved' },
  ];
  assert.deepEqual(matcher.rankDuplicates(complaint, items).map(item => item.complaint.id), ['b']);
});

test('rejects invalid matching weights', () => {
  assert.throws(() => matcher.compareComplaints({}, {}, { textWeight: 0.2 }), /sum to one/);
});
