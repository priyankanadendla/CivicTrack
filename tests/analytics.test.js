'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {summarizeComplaints}=require('../lib/analytics');
test('aggregates status, priority and department metrics',()=>{const r=summarizeComplaints([{status:'Resolved',priority:'High',department:'Roads'},{status:'Submitted',priority:'Low',department:'Roads'},{status:'In Progress',priority:'Medium',department:'Water'}]);assert.equal(r.total,3);assert.equal(r.byStatus.Resolved,1);assert.equal(r.byDepartment.Roads,2);assert.equal(r.open,2);assert.equal(r.resolutionRate,33.3);});
test('returns zero-safe metrics for empty data',()=>{const r=summarizeComplaints([]);assert.equal(r.total,0);assert.equal(r.resolutionRate,0);});
test('rejects non-array input',()=>assert.throws(()=>summarizeComplaints({}),TypeError));
