'use strict';

const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value, field = 'date') {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}

function dayKey(value) {
  const date = parseDate(value);
  return date.toISOString().slice(0, 10);
}

function dateRange(options = {}) {
  const end = options.end ? parseDate(options.end, 'end') : new Date();
  const start = options.start ? parseDate(options.start, 'start') : new Date(end.getTime() - 29 * 86400000);
  if (start > end) throw new RangeError('start must not be after end.');
  return { start, end };
}

function filterComplaints(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const { start, end } = dateRange(options);
  const statuses = options.statuses ? new Set(options.statuses) : null;
  const departments = options.departments ? new Set(options.departments) : null;
  const categories = options.categories ? new Set(options.categories) : null;
  const priorities = options.priorities ? new Set(options.priorities) : null;
  const search = String(options.search || '').trim().toLocaleLowerCase('en');
  return complaints.filter(item => {
    if (!item || typeof item !== 'object') return false;
    const created = parseDate(item.createdAt || item.created_at || item.submittedAt || start);
    if (created < start || created > end) return false;
    if (statuses && !statuses.has(item.status)) return false;
    if (departments && !departments.has(item.department)) return false;
    if (categories && !categories.has(item.category)) return false;
    if (priorities && !priorities.has(item.priority)) return false;
    if (search) {
      const haystack = [item.reference, item.title, item.description, item.area, item.department]
        .filter(Boolean).join(' ').toLocaleLowerCase('en');
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

function groupCount(items, selector, options = {}) {
  const counts = new Map();
  for (const item of items) {
    const key = selector(item) || options.unknownLabel || 'Unassigned';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function percentile(values, quantile) {
  if (!Number.isFinite(quantile) || quantile < 0 || quantile > 1) throw new RangeError('quantile must be between 0 and 1.');
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * quantile;
  const lower = Math.floor(position);
  const fraction = position - lower;
  return sorted[lower] + ((sorted[Math.min(lower + 1, sorted.length - 1)] - sorted[lower]) * fraction);
}

function durationHours(item) {
  const start = item.createdAt || item.created_at || item.submittedAt;
  const end = item.resolvedAt || item.resolved_at || item.closedAt;
  if (!start || !end) return null;
  const hours = (parseDate(end) - parseDate(start)) / 3600000;
  return hours >= 0 ? hours : null;
}

function resolutionMetrics(items) {
  const durations = items.map(durationHours).filter(Number.isFinite);
  const resolved = items.filter(item => ['Resolved', 'Closed'].includes(item.status)).length;
  const total = items.length;
  return {
    total,
    resolved,
    unresolved: total - resolved,
    resolutionRate: total ? Number((resolved / total * 100).toFixed(2)) : 0,
    medianResolutionHours: median(durations),
    p90ResolutionHours: percentile(durations, 0.9),
    measuredResolutionCount: durations.length,
  };
}

function trendByDay(items, options = {}) {
  const { start, end } = dateRange(options);
  const buckets = new Map();
  for (let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    buckets.set(dayKey(cursor), { date: dayKey(cursor), submitted: 0, resolved: 0, rejected: 0 });
  }
  for (const item of items) {
    const created = item.createdAt || item.created_at || item.submittedAt;
    if (created && buckets.has(dayKey(created))) buckets.get(dayKey(created)).submitted += 1;
    const resolved = item.resolvedAt || item.resolved_at;
    if (resolved && buckets.has(dayKey(resolved))) buckets.get(dayKey(resolved)).resolved += 1;
    const rejected = item.rejectedAt || item.rejected_at;
    if (rejected && buckets.has(dayKey(rejected))) buckets.get(dayKey(rejected)).rejected += 1;
  }
  return [...buckets.values()];
}

function departmentPerformance(items) {
  const departments = new Map();
  for (const item of items) {
    const name = item.department || 'Unassigned';
    if (!departments.has(name)) departments.set(name, []);
    departments.get(name).push(item);
  }
  return [...departments.entries()].map(([department, records]) => ({
    department,
    ...resolutionMetrics(records),
    highPriorityOpen: records.filter(item => item.priority === 'High' && !['Resolved', 'Rejected', 'Closed'].includes(item.status)).length,
  })).sort((a, b) => b.total - a.total || a.department.localeCompare(b.department));
}

function buildOperationsReport(complaints, options = {}) {
  const filtered = filterComplaints(complaints, options);
  return {
    generatedAt: (options.now ? parseDate(options.now) : new Date()).toISOString(),
    period: {
      start: dateRange(options).start.toISOString(),
      end: dateRange(options).end.toISOString(),
    },
    metrics: resolutionMetrics(filtered),
    byStatus: groupCount(filtered, item => item.status),
    byPriority: groupCount(filtered, item => item.priority),
    byCategory: groupCount(filtered, item => item.category),
    byDepartment: departmentPerformance(filtered),
    trend: trendByDay(filtered, options),
  };
}

function comparePeriods(current, previous) {
  const keys = ['total', 'resolved', 'resolutionRate', 'medianResolutionHours'];
  return Object.fromEntries(keys.map(key => {
    const before = previous && Number.isFinite(previous[key]) ? previous[key] : 0;
    const after = current && Number.isFinite(current[key]) ? current[key] : 0;
    return [key, { current: after, previous: before, change: Number((after - before).toFixed(2)) }];
  }));
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function reportToCsv(report) {
  if (!report || !report.metrics || !Array.isArray(report.byDepartment)) throw new TypeError('A valid operations report is required.');
  const rows = [
    ['section', 'name', 'count', 'resolution_rate', 'median_resolution_hours'],
    ['summary', 'all', report.metrics.total, report.metrics.resolutionRate, report.metrics.medianResolutionHours],
    ...report.byDepartment.map(item => ['department', item.department, item.total, item.resolutionRate, item.medianResolutionHours]),
    ...report.byStatus.map(item => ['status', item.key, item.count, '', '']),
    ...report.byPriority.map(item => ['priority', item.key, item.count, '', '']),
  ];
  return rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

module.exports = {
  parseDate, dayKey, dateRange, filterComplaints, groupCount, median, percentile,
  durationHours, resolutionMetrics, trendByDay, departmentPerformance,
  buildOperationsReport, comparePeriods, reportToCsv, VALID_DATE,
};
