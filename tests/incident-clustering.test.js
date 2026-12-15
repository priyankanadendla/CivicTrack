'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const clustering = require('../lib/incident-clustering');

const incidents = [
  { reference: 'CT-1', category: 'Roads', status: 'Submitted', priority: 'High', location: { latitude: 17, longitude: 78 } },
  { reference: 'CT-2', category: 'Roads', status: 'In Progress', priority: 'Medium', location: { latitude: 17.0002, longitude: 78.0001 } },
  { reference: 'CT-3', category: 'Roads', status: 'Resolved', priority: 'High', location: { latitude: 17.0001, longitude: 78.0002 } },
  { reference: 'CT-4', category: 'Waste', status: 'Submitted', priority: 'Low', location: { latitude: 18, longitude: 79 } },
];

test('clusters nearby incidents only within the same category', () => {
  const clusters = clustering.clusterIncidents(incidents, { radiusKm: 0.1, minimumPoints: 2 });
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].count, 3);
  assert.equal(clusters[0].openCount, 2);
});

test('summarizes high-priority hotspots', () => {
  const clusters = clustering.clusterIncidents(incidents, { radiusKm: 0.1 });
  const hotspots = clustering.hotspotSummary(clusters, { minimumOpenCount: 1 });
  assert.equal(hotspots[0].severity, 'elevated');
});

test('finds the nearest cluster within a distance limit', () => {
  const clusters = clustering.clusterIncidents(incidents, { radiusKm: 0.1 });
  const nearest = clustering.nearestCluster({ latitude: 17, longitude: 78 }, clusters, { maximumDistanceKm: 1 });
  assert.equal(nearest.count, 3);
});

test('returns aggregate hotspot trend and validates bad inputs', () => {
  const summary = clustering.clusterTrend(incidents, { radiusKm: 0.1 });
  assert.equal(summary.clusterCount, 1);
  assert.equal(summary.incidentCount, 3);
  assert.throws(() => clustering.clusterIncidents(incidents, { radiusKm: 0 }), /positive/);
});
