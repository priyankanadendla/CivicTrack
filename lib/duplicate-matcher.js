'use strict';

const { distanceKm } = require('./geo-distance');

const DEFAULTS = Object.freeze({
  textWeight: 0.65,
  distanceWeight: 0.25,
  categoryWeight: 0.10,
  maximumDistanceKm: 0.75,
  minimumScore: 0.62,
  minimumTokenLength: 2,
});

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'at', 'be', 'been', 'for', 'from', 'in', 'is',
  'it', 'near', 'of', 'on', 'or', 'the', 'to', 'was', 'with', 'very',
]);

function normalizeText(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value, options = {}) {
  const minimumLength = options.minimumTokenLength ?? DEFAULTS.minimumTokenLength;
  return [...new Set(normalizeText(value).split(' ')
    .filter(token => token.length >= minimumLength && !STOP_WORDS.has(token)))];
}

function jaccardSimilarity(left, right) {
  const a = new Set(Array.isArray(left) ? left : tokenize(left));
  const b = new Set(Array.isArray(right) ? right : tokenize(right));
  if (!a.size && !b.size) return 1;
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function diceSimilarity(left, right) {
  const a = new Set(Array.isArray(left) ? left : tokenize(left));
  const b = new Set(Array.isArray(right) ? right : tokenize(right));
  if (!a.size && !b.size) return 1;
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return (2 * intersection) / (a.size + b.size);
}

function textSimilarity(left, right) {
  const leftTokens = tokenize(left);
  const rightTokens = tokenize(right);
  const jaccard = jaccardSimilarity(leftTokens, rightTokens);
  const dice = diceSimilarity(leftTokens, rightTokens);
  return Number((jaccard * 0.6 + dice * 0.4).toFixed(4));
}

function categorySimilarity(left, right) {
  if (!left || !right) return 0.5;
  return normalizeText(left) === normalizeText(right) ? 1 : 0;
}

function distanceSimilarity(distance, maximumDistance) {
  if (distance > maximumDistance) return 0;
  if (maximumDistance === 0) return distance === 0 ? 1 : 0;
  return Math.max(0, 1 - distance / maximumDistance);
}

function validateWeights(weights) {
  const sum = weights.textWeight + weights.distanceWeight + weights.categoryWeight;
  if (Object.values(weights).some(value => !Number.isFinite(value) || value < 0)) {
    throw new TypeError('Matching weights and thresholds must be non-negative numbers.');
  }
  if (Math.abs(sum - 1) > 0.000001) throw new RangeError('Matching weights must sum to one.');
  if (weights.maximumDistanceKm <= 0 || weights.minimumScore > 1) {
    throw new RangeError('Distance must be positive and minimumScore cannot exceed one.');
  }
}

function compareComplaints(candidate, existing, options = {}) {
  if (!candidate || !existing) throw new TypeError('Both complaints are required.');
  const settings = { ...DEFAULTS, ...options };
  validateWeights(settings);
  const text = textSimilarity(
    [candidate.title, candidate.description].filter(Boolean).join(' '),
    [existing.title, existing.description].filter(Boolean).join(' '),
  );
  let distance = null;
  let location = 0.5;
  if (candidate.location && existing.location) {
    distance = distanceKm(candidate.location, existing.location);
    location = distanceSimilarity(distance, settings.maximumDistanceKm);
  }
  const category = categorySimilarity(candidate.category, existing.category);
  const score = Number((
    text * settings.textWeight
    + location * settings.distanceWeight
    + category * settings.categoryWeight
  ).toFixed(4));
  const reasons = [];
  if (text >= 0.55) reasons.push('Descriptions share meaningful terms.');
  if (distance !== null && distance <= settings.maximumDistanceKm) reasons.push('Reported locations are nearby.');
  if (category === 1) reasons.push('Complaint categories match.');
  return {
    score,
    isPotentialDuplicate: score >= settings.minimumScore,
    components: { text, location, category, distanceKm: distance },
    reasons,
  };
}

function rankDuplicates(complaint, existingComplaints, options = {}) {
  if (!Array.isArray(existingComplaints)) throw new TypeError('existingComplaints must be an array.');
  const excludedStatuses = new Set(options.excludedStatuses || ['Resolved', 'Rejected', 'Closed']);
  const excludedId = options.excludeId || complaint.id;
  return existingComplaints
    .filter(item => item && item.id !== excludedId && !excludedStatuses.has(item.status))
    .map(item => ({ complaint: item, ...compareComplaints(complaint, item, options) }))
    .filter(item => item.isPotentialDuplicate)
    .sort((a, b) => b.score - a.score || String(a.complaint.reference || '').localeCompare(String(b.complaint.reference || '')));
}

function explainDuplicateMatch(match) {
  if (!match || !match.components) throw new TypeError('A duplicate match result is required.');
  const { text, location, category, distanceKm: distance } = match.components;
  const explanation = [];
  explanation.push(text >= 0.55 ? 'strong description overlap' : 'limited description overlap');
  explanation.push(distance === null ? 'location unavailable' : distance <= 0.25 ? 'very close location' : distance <= 0.75 ? 'nearby location' : 'distant location');
  explanation.push(category === 1 ? 'same category' : 'different or missing category');
  return explanation.join('; ');
}

module.exports = {
  DEFAULTS, normalizeText, tokenize, jaccardSimilarity, diceSimilarity,
  textSimilarity, compareComplaints, rankDuplicates, explainDuplicateMatch,
};
