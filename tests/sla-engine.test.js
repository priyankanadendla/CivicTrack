'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sla = require('../lib/sla-engine');

test('evaluates acknowledgement and resolution targets for high priority work', () => {
  const result = sla.evaluateSla({
    priority: 'High', createdAt: '2026-01-01T00:00:00Z',
  }, { now: '2026-01-01T01:00:00Z' });
  assert.equal(result.acknowledgement.breached, true);
  assert.equal(result.resolution.breached, false);
  assert.equal(result.stage, 'acknowledgement-overdue');
});

test('subtracts approved SLA pause intervals', () => {
  const result = sla.evaluateSla({
    priority: 'High', createdAt: '2026-01-01T00:00:00Z',
    slaPauses: [{ startedAt: '2026-01-01T00:30:00Z', endedAt: '2026-01-01T01:00:00Z' }],
  }, { now: '2026-01-01T01:00:00Z' });
  assert.equal(result.acknowledgement.elapsedMinutes, 30);
  assert.equal(result.acknowledgement.breached, false);
});

test('assigns escalation levels and recommended actions', () => {
  const evaluation = sla.evaluateSla({
    priority: 'High', createdAt: '2026-01-01T00:00:00Z',
  }, { now: '2026-01-01T12:00:00Z' });
  assert.equal(sla.escalationLevel(evaluation), 4);
  assert.equal(sla.buildEscalationAction({ reference: 'CT-1' }, evaluation).recommendedAction, 'manager-review');
});

test('summarizes SLA status by priority', () => {
  const summary = sla.summarizeSla([
    { id: '1', priority: 'High', createdAt: '2026-01-01T00:00:00Z' },
    { id: '2', priority: 'Low', createdAt: '2026-01-01T00:00:00Z' },
  ], { now: '2026-01-01T01:00:00Z' });
  assert.equal(summary.total, 2);
  assert.equal(summary.byPriority.High.total, 1);
});

test('rejects missing or invalid SLA inputs', () => {
  assert.throws(() => sla.evaluateSla({ priority: 'Urgent', createdAt: '2026-01-01' }), /No SLA target/);
  assert.throws(() => sla.evaluateSla({ priority: 'High', createdAt: 'not-a-date' }), /valid timestamp/);
});
