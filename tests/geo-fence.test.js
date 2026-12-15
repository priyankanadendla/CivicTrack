'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../lib/geo-fence');

const square = [
  { latitude: 17.0, longitude: 78.0 },
  { latitude: 17.0, longitude: 78.1 },
  { latitude: 17.1, longitude: 78.1 },
  { latitude: 17.1, longitude: 78.0 },
];

test('classifies points inside, outside and on polygon boundaries', () => {
  assert.equal(geo.classifyPoint({ latitude: 17.05, longitude: 78.05 }, square), 'inside');
  assert.equal(geo.classifyPoint({ latitude: 17.2, longitude: 78.2 }, square), 'outside');
  assert.equal(geo.classifyPoint(square[0], square), 'boundary');
});

test('normalizes open rings and rejects malformed coordinates', () => {
  assert.equal(geo.normalizeRing(square).length, 5);
  assert.throws(() => geo.normalizeRing([{ latitude: 0, longitude: 0 }]), /three vertices/);
  assert.throws(() => geo.coordinate({ latitude: 91, longitude: 0 }), /latitude/);
});

test('calculates useful area, centroid and bounds', () => {
  assert.ok(geo.polygonAreaKm2(square) > 100);
  const center = geo.polygonCentroid(square);
  assert.ok(Math.abs(center.latitude - 17.05) < 0.001);
  assert.deepEqual(geo.boundingBox(square), { south: 17, north: 17.1, west: 78, east: 78.1 });
});

test('selects the highest-priority matching municipal zone', () => {
  const result = geo.locateInZones({ latitude: 17.05, longitude: 78.05 }, [
    { id: 'ward-2', boundary: square, priority: 2 },
    { id: 'ward-1', boundary: square, priority: 1 },
  ]);
  assert.equal(result.zone.id, 'ward-2');
  assert.equal(result.ambiguous, true);
});

test('rejects invalid boundary tolerances and malformed zone collections', () => {
  assert.throws(() => geo.classifyPoint(square[0], square, { boundaryToleranceKm: -1 }), /non-negative/);
  assert.throws(() => geo.locateInZones(square[0], {}), /array/);
});
