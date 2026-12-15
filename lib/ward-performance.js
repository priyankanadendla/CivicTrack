'use strict';

const TERMINAL = new Set(['Resolved', 'Rejected', 'Closed']);

function safeNumber(value) {
  return Number.isFinite(value) ? value : 0;
}

function percentage(numerator, denominator) {
  return denominator ? Number((numerator / denominator * 100).toFixed(2)) : 0;
}

function groupByWard(complaints) {
  const groups = new Map();
  for (const item of complaints) {
    const ward = String(item.ward || item.wardCode || item.area || 'Unmapped');
    if (!groups.has(ward)) groups.set(ward, []);
    groups.get(ward).push(item);
  }
  return groups;
}

function wardMetrics(ward, items, options = {}) {
  const completed = items.filter(item => TERMINAL.has(item.status));
  const resolved = items.filter(item => item.status === 'Resolved' || item.status === 'Closed');
  const overdue = items.filter(item => item.slaStatus === 'overdue' || item.slaBreached === true);
  const highPriority = items.filter(item => item.priority === 'High');
  const feedback = (options.feedback || []).filter(item => items.some(complaint =>
    complaint.id === item.complaintId || complaint.reference === item.reference));
  const ratings = feedback.map(item => item.rating).filter(value => Number.isInteger(value) && value >= 1 && value <= 5);
  const averageRating = ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null;
  return {
    ward,
    total: items.length,
    open: items.length - completed.length,
    resolved: resolved.length,
    rejected: items.filter(item => item.status === 'Rejected').length,
    resolutionRate: percentage(resolved.length, items.length),
    overdue: overdue.length,
    overdueRate: percentage(overdue.length, items.length),
    highPriorityOpen: highPriority.filter(item => !TERMINAL.has(item.status)).length,
    feedbackResponses: ratings.length,
    averageRating: averageRating === null ? null : Number(averageRating.toFixed(2)),
    estimatedAffectedPeople: items.reduce((sum, item) => sum + Math.max(0, safeNumber(item.affectedPeople)), 0),
  };
}

function rankWards(metrics, options = {}) {
  if (!Array.isArray(metrics)) throw new TypeError('metrics must be an array.');
  const minimumVolume = options.minimumVolume || 1;
  const direction = options.direction === 'best' ? -1 : 1;
  return metrics.filter(item => item.total >= minimumVolume)
    .slice().sort((a, b) => direction * (a.resolutionRate - b.resolutionRate)
      || -direction * (a.overdueRate - b.overdueRate) || a.ward.localeCompare(b.ward));
}

function buildWardReport(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const metrics = [...groupByWard(complaints).entries()]
    .map(([ward, items]) => wardMetrics(ward, items, options));
  const total = complaints.length;
  const resolved = complaints.filter(item => item.status === 'Resolved' || item.status === 'Closed').length;
  return {
    generatedAt: (options.now ? new Date(options.now) : new Date()).toISOString(),
    wardCount: metrics.length,
    totalComplaints: total,
    overallResolutionRate: percentage(resolved, total),
    bestPerforming: rankWards(metrics, { direction: 'best', minimumVolume: options.minimumVolume || 1 }).slice(0, 5),
    needsAttention: rankWards(metrics, { minimumVolume: options.minimumVolume || 1 }).slice(0, 5),
    wards: metrics.sort((a, b) => b.total - a.total || a.ward.localeCompare(b.ward)),
  };
}

function compareWardPeriods(current, previous) {
  const old = new Map(previous.map(item => [item.ward, item]));
  return current.map(item => {
    const before = old.get(item.ward);
    return {
      ward: item.ward,
      currentResolutionRate: item.resolutionRate,
      previousResolutionRate: before ? before.resolutionRate : null,
      resolutionRateChange: before ? Number((item.resolutionRate - before.resolutionRate).toFixed(2)) : null,
      currentOverdue: item.overdue,
      previousOverdue: before ? before.overdue : null,
    };
  });
}

module.exports = { TERMINAL, safeNumber, percentage, groupByWard, wardMetrics, rankWards, buildWardReport, compareWardPeriods };
