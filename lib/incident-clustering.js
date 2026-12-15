'use strict';

const { distanceKm } = require('./geo-distance');

function validPoint(item) {
  return item && item.location
    && Number.isFinite(item.location.latitude)
    && item.location.latitude >= -90 && item.location.latitude <= 90
    && Number.isFinite(item.location.longitude)
    && item.location.longitude >= -180 && item.location.longitude <= 180;
}

function centroid(items) {
  if (!items.length) return null;
  const latitude = items.reduce((sum, item) => sum + item.location.latitude, 0) / items.length;
  const longitude = items.reduce((sum, item) => sum + item.location.longitude, 0) / items.length;
  return { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) };
}

function categoryKey(item) {
  return String(item.category || 'Uncategorized').trim().toLowerCase();
}

function clusterIncidents(items, options = {}) {
  if (!Array.isArray(items)) throw new TypeError('items must be an array.');
  const radiusKm = options.radiusKm ?? 0.25;
  const minimumPoints = options.minimumPoints ?? 2;
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) throw new RangeError('radiusKm must be positive.');
  if (!Number.isInteger(minimumPoints) || minimumPoints < 1) throw new RangeError('minimumPoints must be positive.');
  const records = items.filter(validPoint).map((item, index) => ({ item, index, visited: false }));
  const clusters = [];
  for (const record of records) {
    if (record.visited) continue;
    record.visited = true;
    const group = [record];
    const queue = [record];
    while (queue.length) {
      const current = queue.shift();
      for (const candidate of records) {
        if (candidate.visited || categoryKey(candidate.item) !== categoryKey(current.item)) continue;
        if (distanceKm(current.item.location, candidate.item.location) <= radiusKm) {
          candidate.visited = true;
          group.push(candidate);
          queue.push(candidate);
        }
      }
    }
    if (group.length < minimumPoints) continue;
    const members = group.map(entry => entry.item);
    const center = centroid(members);
    const distances = members.map(item => distanceKm(center, item.location));
    clusters.push({
      id: `cluster-${clusters.length + 1}`,
      category: members[0].category || 'Uncategorized',
      count: members.length,
      center,
      radiusKm: Number(Math.max(...distances).toFixed(4)),
      references: members.map(item => item.reference || item.id || null),
      openCount: members.filter(item => !['Resolved', 'Rejected', 'Closed'].includes(item.status)).length,
      highPriorityCount: members.filter(item => item.priority === 'High').length,
    });
  }
  return clusters.sort((a, b) => b.openCount - a.openCount || b.count - a.count);
}

function hotspotSummary(clusters, options = {}) {
  if (!Array.isArray(clusters)) throw new TypeError('clusters must be an array.');
  const threshold = options.minimumOpenCount ?? 3;
  return clusters.filter(cluster => cluster.openCount >= threshold)
    .map(cluster => ({
      ...cluster,
      severity: cluster.highPriorityCount >= 3 ? 'critical'
        : cluster.highPriorityCount > 0 ? 'elevated' : 'watch',
    }))
    .sort((a, b) => b.highPriorityCount - a.highPriorityCount || b.openCount - a.openCount);
}

function nearestCluster(point, clusters, options = {}) {
  if (!validPoint({ location: point })) throw new TypeError('A valid location is required.');
  if (!Array.isArray(clusters)) throw new TypeError('clusters must be an array.');
  const maximumDistanceKm = options.maximumDistanceKm ?? 5;
  const ranked = clusters.map(cluster => ({
    ...cluster,
    distanceKm: distanceKm(point, cluster.center),
  })).filter(cluster => cluster.distanceKm <= maximumDistanceKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  return ranked[0] || null;
}

function clusterTrend(items, options = {}) {
  const clusters = clusterIncidents(items, options);
  return {
    clusterCount: clusters.length,
    incidentCount: clusters.reduce((sum, cluster) => sum + cluster.count, 0),
    openIncidentCount: clusters.reduce((sum, cluster) => sum + cluster.openCount, 0),
    hotspots: hotspotSummary(clusters, options),
    clusters,
  };
}

module.exports = { validPoint, centroid, clusterIncidents, hotspotSummary, nearestCluster, clusterTrend };
