const test=require('node:test'),assert=require('node:assert/strict');const {evaluateEscalation}=require('../lib/escalation-policy');
test('returns highest eligible escalation level',()=>assert.equal(evaluateEscalation({createdAt:'2026-01-01T00:00:00Z'},new Date('2026-01-04T00:00:00Z')).escalation.level,3));
test('shows next threshold when not due',()=>assert.equal(evaluateEscalation({createdAt:'2026-01-01T00:00:00Z'},new Date('2026-01-01T12:00:00Z')).nextEscalation.afterHours,24));
test('rejects invalid date',()=>assert.throws(()=>evaluateEscalation({createdAt:'bad'},new Date()),TypeError));