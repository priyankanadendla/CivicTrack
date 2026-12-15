'use strict';

function validRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

function safeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function groupBy(items, selector) {
  const groups = new Map();
  for (const item of items) {
    const key = selector(item) || 'Unspecified';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function ratingSummary(feedback) {
  if (!Array.isArray(feedback)) throw new TypeError('feedback must be an array.');
  const valid = feedback.filter(item => item && validRating(item.rating));
  const distribution = Object.fromEntries([1, 2, 3, 4, 5].map(rating => [rating, valid.filter(item => item.rating === rating).length]));
  const total = valid.length;
  const average = total ? valid.reduce((sum, item) => sum + item.rating, 0) / total : null;
  const positive = valid.filter(item => item.rating >= 4).length;
  const negative = valid.filter(item => item.rating <= 2).length;
  return {
    totalResponses: total,
    invalidResponses: feedback.length - total,
    averageRating: average === null ? null : Number(average.toFixed(2)),
    positiveRate: total ? Number((positive / total * 100).toFixed(2)) : 0,
    negativeRate: total ? Number((negative / total * 100).toFixed(2)) : 0,
    distribution,
  };
}

function responseRate(complaints, feedback) {
  if (!Array.isArray(complaints) || !Array.isArray(feedback)) throw new TypeError('complaints and feedback must be arrays.');
  const eligible = complaints.filter(item => ['Resolved', 'Closed'].includes(item.status));
  const responded = new Set(feedback.map(item => item.complaintId || item.reference).filter(Boolean));
  const count = eligible.filter(item => responded.has(item.id) || responded.has(item.reference)).length;
  return {
    eligibleComplaints: eligible.length,
    responses: count,
    responseRate: eligible.length ? Number((count / eligible.length * 100).toFixed(2)) : 0,
  };
}

function feedbackByDepartment(feedback, complaints) {
  const departments = new Map(complaints.map(item => [item.id || item.reference, item.department || 'Unassigned']));
  const grouped = groupBy(feedback.filter(item => validRating(item.rating)), item =>
    departments.get(item.complaintId || item.reference) || item.department);
  return [...grouped.entries()].map(([department, items]) => ({
    department,
    ...ratingSummary(items),
  })).sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
}

function feedbackTrend(feedback, options = {}) {
  const start = options.start ? safeDate(options.start) : new Date(Date.now() - 29 * 86400000);
  const end = options.end ? safeDate(options.end) : new Date();
  if (!start || !end || start > end) throw new RangeError('A valid feedback trend date range is required.');
  const buckets = new Map();
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  while (cursor.getTime() <= last) {
    buckets.set(cursor.toISOString().slice(0, 10), []);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  for (const item of feedback) {
    const date = safeDate(item.submittedAt || item.createdAt);
    const key = date && date.toISOString().slice(0, 10);
    if (key && buckets.has(key) && validRating(item.rating)) buckets.get(key).push(item.rating);
  }
  return [...buckets.entries()].map(([date, ratings]) => ({
    date,
    responses: ratings.length,
    averageRating: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2)) : null,
  }));
}

function feedbackInsights(feedback, complaints, options = {}) {
  const summary = ratingSummary(feedback);
  const lowRatings = feedback.filter(item => validRating(item.rating) && item.rating <= 2);
  const unresolvedFollowUps = lowRatings.filter(item => item.followUpRequired === true && item.followUpCompleted !== true);
  return {
    summary,
    responseRate: responseRate(complaints, feedback),
    byDepartment: feedbackByDepartment(feedback, complaints),
    trend: feedbackTrend(feedback, options),
    followUp: { lowRatingCount: lowRatings.length, pendingCount: unresolvedFollowUps.length },
  };
}

module.exports = { validRating, safeDate, groupBy, ratingSummary, responseRate, feedbackByDepartment, feedbackTrend, feedbackInsights };
