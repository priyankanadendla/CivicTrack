'use strict';

const OPERATORS = new Set(['eq', 'neq', 'in', 'notIn', 'contains', 'gt', 'gte', 'lt', 'lte', 'exists', 'matches']);

function getPath(source, path) {
  return String(path).split('.').reduce((value, key) => value == null ? undefined : value[key], source);
}

function compare(actual, operator, expected) {
  switch (operator) {
    case 'eq': return actual === expected;
    case 'neq': return actual !== expected;
    case 'in': return Array.isArray(expected) && expected.includes(actual);
    case 'notIn': return Array.isArray(expected) && !expected.includes(actual);
    case 'contains': return Array.isArray(actual) ? actual.includes(expected) : String(actual ?? '').includes(String(expected));
    case 'gt': return Number(actual) > Number(expected);
    case 'gte': return Number(actual) >= Number(expected);
    case 'lt': return Number(actual) < Number(expected);
    case 'lte': return Number(actual) <= Number(expected);
    case 'exists': return expected === false ? actual === undefined || actual === null : actual !== undefined && actual !== null;
    case 'matches': return typeof expected === 'string' && new RegExp(expected, 'i').test(String(actual ?? ''));
    default: throw new TypeError(`Unsupported workflow operator: ${operator}`);
  }
}

function validateCondition(condition, depth = 0) {
  if (depth > 8) throw new RangeError('Workflow condition nesting exceeds eight levels.');
  if (!condition || typeof condition !== 'object' || Array.isArray(condition)) throw new TypeError('Workflow condition must be an object.');
  if (condition.all || condition.any) {
    const group = condition.all || condition.any;
    if (!Array.isArray(group) || !group.length) throw new TypeError('Workflow condition groups must be non-empty arrays.');
    group.forEach(item => validateCondition(item, depth + 1));
    return;
  }
  if (!condition.field || !OPERATORS.has(condition.operator)) throw new TypeError('Workflow conditions require a field and supported operator.');
  if (condition.operator === 'matches') {
    if (typeof condition.value !== 'string' || condition.value.length > 120) throw new TypeError('Regular expression rule must be a short string.');
    new RegExp(condition.value, 'i');
  }
}

function evaluateCondition(condition, context) {
  validateCondition(condition);
  if (condition.all) return condition.all.every(item => evaluateCondition(item, context));
  if (condition.any) return condition.any.some(item => evaluateCondition(item, context));
  return compare(getPath(context, condition.field), condition.operator, condition.value);
}

function validateRule(rule) {
  if (!rule || typeof rule !== 'object' || !rule.id || !rule.name) throw new TypeError('Workflow rule id and name are required.');
  validateCondition(rule.when);
  if (!Array.isArray(rule.actions) || !rule.actions.length) throw new TypeError('Workflow rule needs at least one action.');
  for (const action of rule.actions) {
    if (!action || !['assign', 'setPriority', 'notify', 'addTag', 'escalate', 'addNote'].includes(action.type)) {
      throw new TypeError('Workflow rule contains an unsupported action.');
    }
  }
  return rule;
}

function evaluateRules(rules, context, options = {}) {
  if (!Array.isArray(rules)) throw new TypeError('rules must be an array.');
  const now = options.now ? new Date(options.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new TypeError('now must be a valid date.');
  const ordered = rules.slice().sort((a, b) => (b.priority || 0) - (a.priority || 0) || String(a.id).localeCompare(String(b.id)));
  const matched = [];
  for (const rule of ordered) {
    validateRule(rule);
    if (rule.enabled === false || (rule.startsAt && now < new Date(rule.startsAt)) || (rule.endsAt && now > new Date(rule.endsAt))) continue;
    if (!evaluateCondition(rule.when, context)) continue;
    matched.push({
      ruleId: rule.id,
      ruleName: rule.name,
      actions: rule.actions.map(action => ({ ...action })),
      stopProcessing: rule.stopProcessing === true,
    });
    if (rule.stopProcessing === true) break;
  }
  return { evaluatedAt: now.toISOString(), matchedCount: matched.length, matched };
}

function applyActions(complaint, matches, options = {}) {
  if (!complaint || typeof complaint !== 'object' || !Array.isArray(matches)) throw new TypeError('Complaint and matched rules are required.');
  const result = { ...complaint, tags: [...(complaint.tags || [])], automationNotes: [...(complaint.automationNotes || [])] };
  const effects = [];
  for (const match of matches) {
    for (const action of match.actions || []) {
      if (action.type === 'assign' && action.department) result.department = action.department;
      else if (action.type === 'setPriority' && ['Low', 'Medium', 'High'].includes(action.priority)) result.priority = action.priority;
      else if (action.type === 'addTag' && action.tag) result.tags = [...new Set([...result.tags, action.tag])];
      else if (action.type === 'addNote' && action.note) result.automationNotes.push({ ruleId: match.ruleId, note: String(action.note).slice(0, 500), at: (options.now ? new Date(options.now) : new Date()).toISOString() });
      else if (action.type === 'notify' || action.type === 'escalate') effects.push({ ...action, ruleId: match.ruleId });
    }
  }
  return { complaint: result, sideEffects: effects };
}

function simulateWorkflow(rules, complaint, options = {}) {
  const evaluation = evaluateRules(rules, complaint, options);
  const applied = applyActions(complaint, evaluation.matched, options);
  return { ...evaluation, proposedComplaint: applied.complaint, sideEffects: applied.sideEffects };
}

module.exports = { OPERATORS, getPath, compare, validateCondition, evaluateCondition, validateRule, evaluateRules, applyActions, simulateWorkflow };
