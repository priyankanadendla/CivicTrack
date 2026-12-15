'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateComplaintInput}=require('../lib/complaint-validation');
test('normalizes valid complaint and applies defaults',()=>{const r=validateComplaintInput({title:' Pothole ',citizen:' A ',area:' Ward 1 '});assert.equal(r.valid,true);assert.equal(r.value.title,'Pothole');assert.equal(r.value.priority,'Medium');});
test('reports missing fields and invalid enums',()=>{const r=validateComplaintInput({title:'',citizen:'A',area:'B',priority:'Urgent'});assert.equal(r.valid,false);assert.ok(r.errors.title);assert.ok(r.errors.priority);});
test('supports partial updates',()=>{const r=validateComplaintInput({status:'Resolved'},{partial:true});assert.equal(r.valid,true);assert.deepEqual(r.value,{status:'Resolved'});});
test('enforces limits and rejects arrays',()=>{assert.equal(validateComplaintInput({title:'x'.repeat(161),citizen:'A',area:'B'}).valid,false);assert.equal(validateComplaintInput([]).valid,false);});
