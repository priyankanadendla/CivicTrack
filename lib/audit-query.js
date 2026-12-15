'use strict';

function validEvent(event) {
  return event && typeof event === 'object' && event.event && typeof event.event === 'object';
}

function eventTimestamp(record) {
  const value = record.event.timestamp || record.timestamp || record.createdAt;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeActor(value) {
  return String(value || '').trim().toLowerCase();
}

function queryAuditEvents(records, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('Audit records must be an array.');
  const from = options.from ? new Date(options.from) : null;
  const to = options.to ? new Date(options.to) : null;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
    throw new TypeError('Audit query boundaries must be valid dates.');
  }
  if (from && to && from > to) throw new RangeError('from must not be after to.');
  const actor = normalizeActor(options.actor);
  const action = String(options.action || '').toLowerCase();
  const entityId = options.entityId ? String(options.entityId) : null;
  const search = String(options.search || '').toLowerCase();
  const filtered = records.filter(record => {
    if (!validEvent(record)) return false;
    const event = record.event;
    const timestamp = eventTimestamp(record);
    if (from && (!timestamp || timestamp < from)) return false;
    if (to && (!timestamp || timestamp > to)) return false;
    if (actor && normalizeActor(event.actor) !== actor) return false;
    if (action && String(event.action || event.type || '').toLowerCase() !== action) return false;
    if (entityId && String(event.entityId || event.complaintId || '') !== entityId) return false;
    if (search) {
      const text = JSON.stringify(event).toLowerCase();
      if (!text.includes(search)) return false;
    }
    return true;
  });
  const direction = options.direction === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    const left = eventTimestamp(a)?.getTime() || 0;
    const right = eventTimestamp(b)?.getTime() || 0;
    return (left - right) * direction;
  });
  const limit = options.limit ?? 100;
  const offset = options.offset ?? 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new RangeError('limit must be between 1 and 1000.');
  if (!Number.isInteger(offset) || offset < 0) throw new RangeError('offset must be non-negative.');
  return {
    total: filtered.length,
    offset,
    limit,
    items: filtered.slice(offset, offset + limit),
  };
}

function summarizeAuditEvents(records) {
  if (!Array.isArray(records)) throw new TypeError('Audit records must be an array.');
  const actions = new Map();
  const actors = new Map();
  const entities = new Map();
  let earliest = null;
  let latest = null;
  for (const record of records) {
    if (!validEvent(record)) continue;
    const event = record.event;
    const action = event.action || event.type || 'unknown';
    const actor = event.actor || 'system';
    const entity = event.entityId || event.complaintId || 'unknown';
    actions.set(action, (actions.get(action) || 0) + 1);
    actors.set(actor, (actors.get(actor) || 0) + 1);
    entities.set(entity, (entities.get(entity) || 0) + 1);
    const timestamp = eventTimestamp(record);
    if (timestamp && (!earliest || timestamp < earliest)) earliest = timestamp;
    if (timestamp && (!latest || timestamp > latest)) latest = timestamp;
  }
  const rank = map => [...map.entries()].map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
  return {
    totalEvents: records.filter(validEvent).length,
    byAction: rank(actions),
    byActor: rank(actors),
    byEntity: rank(entities),
    firstEventAt: earliest && earliest.toISOString(),
    lastEventAt: latest && latest.toISOString(),
  };
}

function detectAuditGaps(records, options = {}) {
  if (!Array.isArray(records)) throw new TypeError('Audit records must be an array.');
  const maximumGapMs = options.maximumGapMs ?? 24 * 60 * 60 * 1000;
  if (!Number.isFinite(maximumGapMs) || maximumGapMs <= 0) throw new RangeError('maximumGapMs must be positive.');
  const ordered = records.filter(validEvent).map(record => ({ record, date: eventTimestamp(record) }))
    .filter(item => item.date).sort((a, b) => a.date - b.date);
  const gaps = [];
  for (let index = 1; index < ordered.length; index += 1) {
    const durationMs = ordered[index].date - ordered[index - 1].date;
    if (durationMs > maximumGapMs) gaps.push({
      from: ordered[index - 1].date.toISOString(),
      to: ordered[index].date.toISOString(),
      durationMs,
    });
  }
  return gaps;
}

module.exports = { validEvent, eventTimestamp, queryAuditEvents, summarizeAuditEvents, detectAuditGaps };
