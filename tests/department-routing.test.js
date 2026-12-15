'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const routing = require('../lib/department-routing');

test('routes complaints using category and phrase signals', () => {
  const result = routing.routeComplaint({ title: 'Large pothole near school', description: 'Road surface is damaged.' });
  assert.equal(result.department, 'Roads & Infrastructure');
  assert.ok(result.confidence > 0);
});

test('returns review-required fallback for unknown complaint descriptions', () => {
  const result = routing.routeComplaint({ title: 'Something happened', description: 'Please inspect this place.' });
  assert.equal(result.needsReview, true);
});

test('ranks candidates and applies caller-provided routing rules', () => {
  const result = routing.routeComplaint({ title: 'Streetlight is broken' }, {
    rules: [{ category: 'Lighting', department: 'Electrical', keywords: ['streetlight', 'lamp'] }],
  });
  assert.equal(result.department, 'Electrical');
  assert.equal(result.candidates[0].matches.includes('streetlight'), true);
});

test('requires an actor and a reason for manual overrides', () => {
  assert.throws(() => routing.validateManualOverride({ department: 'Roads', reason: 'fix' }, 'admin'), /eight characters/);
  const result = routing.validateManualOverride({ department: 'Roads', reason: 'Incorrect category mapping' }, 'admin');
  assert.equal(result.actor, 'admin');
});

test('routes a batch while preserving each complaint reference', () => {
  const result = routing.routeBatch([{ reference: 'CT-1', title: 'garbage bin overflowing' }]);
  assert.equal(result[0].reference, 'CT-1');
});
