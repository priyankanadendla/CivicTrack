'use strict';

const EARTH_RADIUS_KM = 6371.0088;
const EPSILON = 1e-10;

function coordinate(point, label = 'coordinate') {
  if (!point || typeof point !== 'object') throw new TypeError(`A ${label} object is required.`);
  const latitude = Number(point.latitude);
  const longitude = Number(point.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError(`${label}.latitude must be between -90 and 90.`);
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError(`${label}.longitude must be between -180 and 180.`);
  }
  return { latitude, longitude };
}

function normalizeRing(input) {
  if (!Array.isArray(input) || input.length < 3) throw new TypeError('A polygon ring needs at least three vertices.');
  const ring = input.map((point, index) => coordinate(point, `vertices[${index}]`));
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first.latitude !== last.latitude || first.longitude !== last.longitude) ring.push({ ...first });
  if (ring.length < 4) throw new TypeError('A closed polygon ring needs at least four coordinates.');
  return ring;
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function haversineKm(a, b) {
  const start = coordinate(a, 'start');
  const end = coordinate(b, 'end');
  const latitudeDelta = toRadians(end.latitude - start.latitude);
  const longitudeDelta = toRadians(end.longitude - start.longitude);
  const h = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(toRadians(start.latitude)) * Math.cos(toRadians(end.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, h)));
}

function project(point, referenceLatitude) {
  const latitudeScale = 111.132;
  const longitudeScale = 111.320 * Math.cos(toRadians(referenceLatitude));
  return {
    x: point.longitude * longitudeScale,
    y: point.latitude * latitudeScale,
  };
}

function pointOnSegment(point, start, end, toleranceKm = 0.00001) {
  const reference = (point.latitude + start.latitude + end.latitude) / 3;
  const p = project(point, reference);
  const a = project(start, reference);
  const b = project(end, reference);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared <= EPSILON) return Math.hypot(p.x - a.x, p.y - a.y) <= toleranceKm;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)) <= toleranceKm;
}

function classifyPoint(pointInput, ringInput, options = {}) {
  const point = coordinate(pointInput, 'point');
  const ring = normalizeRing(ringInput);
  const boundaryToleranceKm = options.boundaryToleranceKm ?? 0.00001;
  if (!Number.isFinite(boundaryToleranceKm) || boundaryToleranceKm < 0) {
    throw new RangeError('boundaryToleranceKm must be a non-negative number.');
  }

  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const a = ring[previous];
    const b = ring[index];
    if (pointOnSegment(point, a, b, boundaryToleranceKm)) return 'boundary';
    const crossesLatitude = (a.latitude > point.latitude) !== (b.latitude > point.latitude);
    if (!crossesLatitude) continue;
    const longitudeAtLatitude = ((b.longitude - a.longitude) * (point.latitude - a.latitude))
      / (b.latitude - a.latitude) + a.longitude;
    if (point.longitude < longitudeAtLatitude) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}

function polygonAreaKm2(ringInput) {
  const ring = normalizeRing(ringInput);
  const reference = ring.reduce((sum, point) => sum + point.latitude, 0) / ring.length;
  const points = ring.map(point => project(point, reference));
  let twiceArea = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    twiceArea += points[index].x * points[index + 1].y - points[index + 1].x * points[index].y;
  }
  return Math.abs(twiceArea) / 2;
}

function polygonCentroid(ringInput) {
  const ring = normalizeRing(ringInput);
  const reference = ring.reduce((sum, point) => sum + point.latitude, 0) / ring.length;
  const points = ring.map(point => project(point, reference));
  let areaFactor = 0;
  let x = 0;
  let y = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const cross = points[index].x * points[index + 1].y - points[index + 1].x * points[index].y;
    areaFactor += cross;
    x += (points[index].x + points[index + 1].x) * cross;
    y += (points[index].y + points[index + 1].y) * cross;
  }
  if (Math.abs(areaFactor) < EPSILON) {
    const vertices = ring.slice(0, -1);
    return {
      latitude: vertices.reduce((sum, point) => sum + point.latitude, 0) / vertices.length,
      longitude: vertices.reduce((sum, point) => sum + point.longitude, 0) / vertices.length,
    };
  }
  const centroidX = x / (3 * areaFactor);
  const centroidY = y / (3 * areaFactor);
  return {
    latitude: centroidY / 111.132,
    longitude: centroidX / (111.320 * Math.cos(toRadians(reference))),
  };
}

function boundingBox(ringInput) {
  const ring = normalizeRing(ringInput).slice(0, -1);
  const latitudes = ring.map(point => point.latitude);
  const longitudes = ring.map(point => point.longitude);
  return {
    south: Math.min(...latitudes),
    north: Math.max(...latitudes),
    west: Math.min(...longitudes),
    east: Math.max(...longitudes),
  };
}

function boxContains(pointInput, box) {
  const point = coordinate(pointInput, 'point');
  return point.latitude >= box.south && point.latitude <= box.north
    && point.longitude >= box.west && point.longitude <= box.east;
}

function buildZone(zone) {
  if (!zone || typeof zone.id !== 'string' || !zone.id.trim()) throw new TypeError('Zone id is required.');
  const ring = normalizeRing(zone.boundary);
  return {
    id: zone.id,
    name: String(zone.name || zone.id),
    department: zone.department || null,
    priority: Number.isFinite(zone.priority) ? zone.priority : 0,
    boundary: ring,
    bounds: boundingBox(ring),
    areaKm2: polygonAreaKm2(ring),
  };
}

function locateInZones(point, zones, options = {}) {
  coordinate(point, 'point');
  if (!Array.isArray(zones)) throw new TypeError('zones must be an array.');
  const matches = zones.map(zone => buildZone(zone))
    .filter(zone => boxContains(point, zone.bounds))
    .map(zone => ({ ...zone, relation: classifyPoint(point, zone.boundary, options) }))
    .filter(zone => zone.relation !== 'outside')
    .sort((a, b) => b.priority - a.priority || a.areaKm2 - b.areaKm2 || a.id.localeCompare(b.id));
  return {
    matched: matches.length > 0,
    zone: matches[0] || null,
    candidates: matches,
    ambiguous: matches.length > 1,
  };
}

module.exports = {
  coordinate, normalizeRing, haversineKm, classifyPoint, polygonAreaKm2,
  polygonCentroid, boundingBox, boxContains, buildZone, locateInZones,
};
