'use strict';

const CLOSED = new Set(['Resolved', 'Rejected', 'Closed']);

function validDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function safeRatio(numerator, denominator) {
  return denominator ? Number((numerator / denominator).toFixed(4)) : 0;
}

function mean(values) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function complaintAgeHours(complaint, now = new Date()) {
  const created = validDate(complaint.createdAt || complaint.created_at);
  const current = validDate(now);
  if (!created || !current) return null;
  return Math.max(0, (current - created) / 3600000);
}

function calculateBacklog(complaints, now = new Date()) {
  const open = complaints.filter(item => !CLOSED.has(item.status));
  const ages = open.map(item => complaintAgeHours(item, now)).filter(Number.isFinite);
  return {
    openCount: open.length,
    olderThan24Hours: ages.filter(age => age > 24).length,
    olderThan7Days: ages.filter(age => age > 168).length,
    averageAgeHours: mean(ages) === null ? null : Number(mean(ages).toFixed(2)),
    medianAgeHours: median(ages) === null ? null : Number(median(ages).toFixed(2)),
  };
}

function calculateServiceLevel(complaints, options = {}) {
  const eligible = complaints.filter(item => item.slaDueAt && validDate(item.slaDueAt));
  const completed = eligible.filter(item => CLOSED.has(item.status));
  const met = completed.filter(item => {
    const resolved = validDate(item.resolvedAt || item.closedAt || item.updatedAt);
    return resolved && resolved <= validDate(item.slaDueAt);
  });
  const breachedOpen = eligible.filter(item => !CLOSED.has(item.status) && validDate(item.slaDueAt) < validDate(options.now || new Date()));
  return {
    eligibleCount: eligible.length,
    completedCount: completed.length,
    metCount: met.length,
    breachedOpenCount: breachedOpen.length,
    onTimeCompletionRate: safeRatio(met.length, completed.length),
    complianceRate: safeRatio(met.length, eligible.length),
  };
}

function calculateCitizenImpact(complaints, feedback = []) {
  const resolved = complaints.filter(item => item.status === 'Resolved' || item.status === 'Closed');
  const affected = complaints.reduce((sum, item) => sum + (Number.isFinite(item.affectedPeople) ? Math.max(0, item.affectedPeople) : 0), 0);
  const positive = feedback.filter(item => Number.isInteger(item.rating) && item.rating >= 4).length;
  const validFeedback = feedback.filter(item => Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 5).length;
  return {
    resolvedComplaints: resolved.length,
    estimatedPeopleAffected: affected,
    positiveFeedbackRate: safeRatio(positive, validFeedback),
    feedbackResponses: validFeedback,
  };
}

function buildCivicDashboard(complaints, feedback = [], options = {}) {
  if (!Array.isArray(complaints) || !Array.isArray(feedback)) throw new TypeError('complaints and feedback must be arrays.');
  const now = options.now || new Date();
  return {
    generatedAt: validDate(now).toISOString(),
    totalComplaints: complaints.length,
    resolutionRate: safeRatio(complaints.filter(item => CLOSED.has(item.status)).length, complaints.length),
    backlog: calculateBacklog(complaints, now),
    serviceLevel: calculateServiceLevel(complaints, { now }),
    citizenImpact: calculateCitizenImpact(complaints, feedback),
  };
}

module.exports = { CLOSED, validDate, safeRatio, mean, median, complaintAgeHours, calculateBacklog, calculateServiceLevel, calculateCitizenImpact, buildCivicDashboard };
