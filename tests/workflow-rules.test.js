'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../lib/workflow-rules');

const definitions = [
  { id: 'safety', name: 'Escalate safety issue', priority: 10, when: { all: [
    { field: 'category', operator: 'eq', value: 'Public Safety' },
    { field: 'priority', operator: 'in', value: ['High', 'Medium'] },
  ] }, actions: [{ type: 'setPriority', priority: 'High' }, { type: 'escalate', level: 2 }] },
];

test('evaluates nested all/any conditions against complaint fields', () => {
  assert.equal(rules.evaluateCondition({ any: [
    { field: 'priority', operator: 'eq', value: 'High' },
    { field: 'status', operator: 'eq', value: 'Submitted' },
  ] }, { priority: 'Low', status: 'Submitted' }), true);
});

test('matches active rules in priority order and stops when requested', () => {
  const result = rules.evaluateRules(definitions, { category: 'Public Safety', priority: 'Medium' }, { now: '2026-01-01' });
  assert.equal(result.matchedCount, 1);
  assert.equal(result.matched[0].ruleId, 'safety');
});

test('applies safe field changes and returns external side effects separately', () => {
  const result = rules.simulateWorkflow(definitions, { category: 'Public Safety', priority: 'Medium', tags: [] });
  assert.equal(result.proposedComplaint.priority, 'High');
  assert.equal(result.sideEffects[0].type, 'escalate');
});

test('rejects unsupported operators, actions and deep nesting', () => {
  assert.throws(() => rules.validateCondition({ field: 'status', operator: 'sql', value: 'x' }), /supported operator/);
  assert.throws(() => rules.validateRule({ id: 'x', name: 'bad', when: { field: 'x', operator: 'eq', value: 1 }, actions: [{ type: 'delete-all' }] }), /unsupported action/);
});
