'use strict';

function parseTimestamp(value, field = 'timestamp') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`${field} must be a valid timestamp.`);
  return date;
}

function normalizeHistory(events) {
  if (!Array.isArray(events)) throw new TypeError('History events must be an array.');
  return events.map((event, index) => {
    if (!event || typeof event !== 'object') throw new TypeError(`History event ${index} must be an object.`);
    const at = parseTimestamp(event.at || event.timestamp, `events[${index}].at`);
    return { ...event, at: at.toISOString(), _time: at.getTime(), _index: index };
  }).sort((a, b) => a._time - b._time || a._index - b._index)
    .map(({ _time, _index, ...event }) => event);
}

function buildStatusIntervals(events, options = {}) {
  const ordered = normalizeHistory(events);
  const initialStatus = options.initialStatus || 'Submitted';
  const intervals = [];
  let status = initialStatus;
  let start = options.startAt ? parseTimestamp(options.startAt, 'startAt') : (ordered.length ? parseTimestamp(ordered[0].at) : null);
  for (const event of ordered) {
    const at = parseTimestamp(event.at);
    if (start && at >= start) intervals.push({
      status,
      startAt: start.toISOString(),
      endAt: at.toISOString(),
      durationMinutes: Number(((at - start) / 60000).toFixed(2)),
    });
    status = event.to || event.status || status;
    start = at;
  }
  const end = options.endAt ? parseTimestamp(options.endAt, 'endAt') : null;
  if (start && end && end >= start) intervals.push({
    status,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    durationMinutes: Number(((end - start) / 60000).toFixed(2)),
  });
  return intervals;
}

function timeInStatus(events, options = {}) {
  const intervals = buildStatusIntervals(events, options);
  const totals = new Map();
  for (const interval of intervals) totals.set(interval.status, (totals.get(interval.status) || 0) + interval.durationMinutes);
  return {
    intervals,
    totals: Object.fromEntries([...totals.entries()].map(([status, minutes]) => [status, Number(minutes.toFixed(2))])),
    totalMinutes: Number(intervals.reduce((sum, item) => sum + item.durationMinutes, 0).toFixed(2)),
  };
}

function statusAt(events, timestamp, options = {}) {
  const target = parseTimestamp(timestamp, 'timestamp');
  const ordered = normalizeHistory(events);
  let status = options.initialStatus || 'Submitted';
  for (const event of ordered) {
    if (parseTimestamp(event.at) > target) break;
    status = event.to || event.status || status;
  }
  return status;
}

function historySummary(events) {
  const ordered = normalizeHistory(events);
  const transitions = ordered.map(event => ({
    from: event.from || null,
    to: event.to || event.status || null,
    actor: event.actor || 'system',
    at: event.at,
  }));
  const actors = [...new Set(transitions.map(event => event.actor))];
  return {
    eventCount: transitions.length,
    actorCount: actors.length,
    actors,
    firstEventAt: transitions[0] ? transitions[0].at : null,
    lastEventAt: transitions.length ? transitions[transitions.length - 1].at : null,
    transitions,
  };
}

module.exports = { parseTimestamp, normalizeHistory, buildStatusIntervals, timeInStatus, statusAt, historySummary };
