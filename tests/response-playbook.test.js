'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const playbook = require('../lib/response-playbook');

test('selects category playbooks and falls back for unknown categories', () => {
  assert.equal(playbook.selectPlaybook('Roads and streetlights').steps.length, 5);
  assert.equal(playbook.selectPlaybook('Other'), null);
});

test('builds priority-aware response plans with target timestamps', () => {
  const plan = playbook.buildResponsePlan({ reference: 'CT-1', category: 'Waste & cleanliness', priority: 'High' }, { now: '2026-01-01T00:00:00Z' });
  assert.equal(plan.supervisorRequired, true);
  assert.equal(plan.targetResponseAt, '2026-01-01T04:00:00.000Z');
  assert.equal(plan.steps.length, 5);
});

test('tracks completed plan steps without mutating the original', () => {
  const plan = playbook.buildResponsePlan({ category: 'Unknown', priority: 'Low' });
  const updated = playbook.completePlanStep(plan, 1, 'officer-1', { now: '2026-01-01' });
  assert.equal(updated.steps[0].completed, true);
  assert.equal(playbook.planProgress(updated).completionRate, 25);
  assert.equal(plan.steps[0].completed, false);
});

test('rejects invalid step indexes and missing actors', () => {
  const plan = playbook.buildResponsePlan({ category: 'Unknown' });
  assert.throws(() => playbook.completePlanStep(plan, 0, 'staff'), /outside/);
  assert.throws(() => playbook.completePlanStep(plan, 1, ''), /actor/);
});
