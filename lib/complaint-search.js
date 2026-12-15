'use strict';

function normalize(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function tokens(value) {
  return [...new Set(normalize(value).split(' ').filter(token => token.length > 1))];
}

function scoreText(queryTokens, value, weight) {
  const text = normalize(value);
  if (!text) return 0;
  let score = 0;
  for (const token of queryTokens) {
    if (text === token) score += 4 * weight;
    else if (text.startsWith(token)) score += 2 * weight;
    else if (text.includes(token)) score += weight;
  }
  return score;
}

function scoreComplaint(query, complaint, options = {}) {
  const queryTokens = tokens(query);
  if (!queryTokens.length) return 0;
  const weights = { reference: 5, title: 4, category: 3, area: 2, department: 1, description: 0.5, ...(options.weights || {}) };
  const score = scoreText(queryTokens, complaint.reference, weights.reference)
    + scoreText(queryTokens, complaint.title, weights.title)
    + scoreText(queryTokens, complaint.category, weights.category)
    + scoreText(queryTokens, complaint.area, weights.area)
    + scoreText(queryTokens, complaint.department, weights.department)
    + scoreText(queryTokens, complaint.description, weights.description);
  const coverage = queryTokens.filter(token => normalize(JSON.stringify(complaint)).includes(token)).length / queryTokens.length;
  return Number((score * (0.5 + coverage * 0.5)).toFixed(4));
}

function matchesFilters(complaint, filters = {}) {
  for (const field of ['status', 'priority', 'category', 'department', 'area']) {
    const filter = filters[field];
    if (filter === undefined || filter === null || filter === '') continue;
    if (Array.isArray(filter) ? !filter.includes(complaint[field]) : complaint[field] !== filter) return false;
  }
  if (filters.createdAfter && new Date(complaint.createdAt) < new Date(filters.createdAfter)) return false;
  if (filters.createdBefore && new Date(complaint.createdAt) > new Date(filters.createdBefore)) return false;
  if (filters.assignedTo && complaint.assignedTo !== filters.assignedTo) return false;
  if (filters.unassigned === true && complaint.assignedTo) return false;
  if (filters.overdue === true && complaint.slaStatus !== 'overdue') return false;
  return true;
}

function searchComplaints(complaints, query, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const minimumScore = options.minimumScore ?? 0;
  const results = complaints.filter(item => item && matchesFilters(item, options.filters))
    .map((complaint, index) => ({
      complaint,
      score: query ? scoreComplaint(query, complaint, options) : 0,
      originalIndex: index,
    }))
    .filter(item => item.score >= minimumScore)
    .sort((a, b) => b.score - a.score || a.originalIndex - b.originalIndex);
  const offset = options.offset ?? 0;
  const limit = options.limit ?? 50;
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new RangeError('Search pagination is invalid.');
  }
  return {
    total: results.length,
    offset,
    limit,
    items: results.slice(offset, offset + limit).map(({ complaint, score }) => ({ complaint, score })),
    facets: buildFacets(results.map(item => item.complaint)),
  };
}

function buildFacets(complaints) {
  const fields = ['status', 'priority', 'category', 'department'];
  return Object.fromEntries(fields.map(field => {
    const counts = new Map();
    for (const item of complaints) {
      const value = item[field] || 'Unspecified';
      counts.set(value, (counts.get(value) || 0) + 1);
    }
    return [field, [...counts.entries()].map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))];
  }));
}

function searchSuggestions(complaints, prefix, field = 'reference', options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const allowed = new Set(['reference', 'title', 'category', 'area', 'department']);
  if (!allowed.has(field)) throw new TypeError('Unsupported suggestion field.');
  const needle = normalize(prefix);
  if (needle.length < (options.minimumLength || 2)) return [];
  return [...new Set(complaints.map(item => item[field]).filter(Boolean)
    .filter(value => normalize(value).includes(needle)))]
    .sort((a, b) => String(a).localeCompare(String(b)))
    .slice(0, options.limit || 10);
}

module.exports = { normalize, tokens, scoreText, scoreComplaint, matchesFilters, searchComplaints, buildFacets, searchSuggestions };
