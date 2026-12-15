const test=require('node:test'),assert=require('node:assert/strict');const {scoreComplaint}=require('../lib/priority-scoring');
test('scores safety-critical complaint high',()=>assert.equal(scoreComplaint({severity:5,affectedPeople:500,safetyRisk:true,ageHours:72}).priority,'High'));
test('scores minor new complaint low',()=>assert.equal(scoreComplaint({severity:1,affectedPeople:0,safetyRisk:false}).priority,'Low'));
test('rejects invalid severity',()=>assert.throws(()=>scoreComplaint({severity:8,affectedPeople:2,safetyRisk:false}),TypeError));