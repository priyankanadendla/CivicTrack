'use strict';

const DEFAULT_RULES = Object.freeze([
  { category: 'Waste & cleanliness', department: 'Sanitation Department', keywords: ['garbage', 'waste', 'dump', 'litter', 'bin', 'sewage smell'], priority: 20 },
  { category: 'Roads and streetlights', department: 'Roads & Infrastructure', keywords: ['pothole', 'road', 'streetlight', 'street lamp', 'footpath', 'traffic sign'], priority: 20 },
  { category: 'Water and drainage', department: 'Water Supply', keywords: ['water leak', 'pipe', 'drain', 'flood', 'sewer', 'water supply'], priority: 20 },
  { category: 'Public health services', department: 'Public Health', keywords: ['mosquito', 'stray animal', 'health hazard', 'contamination'], priority: 20 },
]);

function normalize(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function validateRules(rules) {
  if (!Array.isArray(rules) || !rules.length) throw new TypeError('At least one routing rule is required.');
  const seen = new Set();
  return rules.map((rule, index) => {
    if (!rule || !rule.department || !Array.isArray(rule.keywords) || !rule.keywords.length) {
      throw new TypeError(`Routing rule ${index} requires department and keywords.`);
    }
    const keywords = rule.keywords.map(normalize).filter(Boolean);
    if (!keywords.length) throw new TypeError(`Routing rule ${index} has no usable keywords.`);
    for (const keyword of keywords) {
      const key = `${normalize(rule.category)}::${keyword}`;
      if (seen.has(key)) throw new Error(`Duplicate routing keyword: ${keyword}`);
      seen.add(key);
    }
    return { ...rule, keywords };
  });
}

function scoreRule(text, rule) {
  let score = 0;
  const matches = [];
  for (const keyword of rule.keywords) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^| )${escaped}( |$)`, 'u');
    if (pattern.test(text)) {
      score += Math.max(1, keyword.split(' ').length * 2);
      matches.push(keyword);
    }
  }
  return { score: score + (Number(rule.priority) || 0) / 100, matches };
}

function routeComplaint(complaint, options = {}) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('Complaint is required.');
  const rules = validateRules(options.rules || DEFAULT_RULES);
  const text = normalize([complaint.title, complaint.description, complaint.category].filter(Boolean).join(' '));
  const results = rules.map(rule => {
    const result = scoreRule(text, rule);
    const categoryMatch = complaint.category && normalize(complaint.category) === normalize(rule.category);
    return {
      category: rule.category,
      department: rule.department,
      score: result.score + (categoryMatch ? 5 : 0),
      matches: result.matches,
      categoryMatch: Boolean(categoryMatch),
    };
  }).filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.department.localeCompare(b.department));
  const winner = results[0] || null;
  const confidence = winner ? Math.min(1, winner.score / (winner.score + 4)) : 0;
  return {
    department: winner ? winner.department : options.fallbackDepartment || null,
    category: winner ? winner.category : null,
    confidence: Number(confidence.toFixed(3)),
    needsReview: !winner || confidence < (options.minimumConfidence ?? 0.45),
    candidates: results.slice(0, options.candidateLimit || 3),
  };
}

function validateManualOverride(override, actor) {
  if (!override || !override.department) throw new TypeError('An override department is required.');
  if (!actor || !String(actor).trim()) throw new TypeError('An override actor is required.');
  const reason = String(override.reason || '').trim();
  if (reason.length < 8) throw new RangeError('Manual routing overrides require a reason of at least eight characters.');
  return {
    department: String(override.department).trim(),
    reason: reason.slice(0, 500),
    actor: String(actor).trim(),
    overriddenAt: new Date().toISOString(),
  };
}

function routeBatch(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  return complaints.map(complaint => ({
    reference: complaint.reference || complaint.id || null,
    ...routeComplaint(complaint, options),
  }));
}

module.exports = { DEFAULT_RULES, normalize, validateRules, scoreRule, routeComplaint, validateManualOverride, routeBatch };
