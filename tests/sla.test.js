'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {getSlaStatus,DEFAULT_SLA_HOURS}=require('../lib/sla');
const base={priority:'High',status:'Submitted',createdAt:'2026-01-01T00:00:00.000Z'};
test('uses priority-specific SLA duration',()=>{assert.equal(getSlaStatus(base,Date.parse(base.createdAt)).dueAt,'2026-01-02T00:00:00.000Z');assert.equal(DEFAULT_SLA_HOURS.Low,120)});
test('marks an expired open complaint as breached',()=>{assert.equal(getSlaStatus(base,Date.parse('2026-01-03')).status,'breached')});
test('marks a complaint near its deadline at risk',()=>{assert.equal(getSlaStatus(base,Date.parse('2026-01-01T20:00:00Z')).status,'at-risk')});
test('closed complaints do not show remaining time',()=>{assert.deepEqual(getSlaStatus({...base,status:'Resolved'},Date.parse('2026-01-03')).remainingMs,null)});
test('rejects invalid timestamps and policies',()=>{assert.throws(()=>getSlaStatus({...base,createdAt:'bad'}),/createdAt/);assert.throws(()=>getSlaStatus({...base,priority:'Urgent'}),/SLA policy/)});
