'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const safety = require('../lib/safety-triage');

test('assigns risk bands based on weighted safety signals', () => {
  assert.equal(safety.assessSafety({ openManhole: true }).band, 'Moderate');
  assert.equal(safety.assessSafety({ exposedElectricalWires: true, injuryReported: true }).band, 'Critical');
});

test('flags emergency events and queue interruption', () => {
  const result = safety.assessSafety({ fireOrSmoke: true });
  assert.equal(result.emergency, true);
  assert.equal(safety.shouldInterruptQueue(result), true);
});

test('sorts triage results by severity and score', () => {
  const result = safety.triageComplaints([
    { id: 'low', safetySignals: {} },
    { id: 'high', safetySignals: { exposedElectricalWires: true } },
  ]);
  assert.equal(result[0].reference, 'high');
});

test('builds a safety notice for an operational handoff', () => {
  const assessment = safety.assessSafety({ openManhole: true });
  const notice = safety.buildSafetyNotice({ reference: 'CT-1' }, assessment, { now: '2026-01-01' });
  assert.equal(notice.complaintReference, 'CT-1');
});
