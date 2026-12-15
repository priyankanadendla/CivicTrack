'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {auditDataset}=require('../lib/data-integrity');
const good={departments:[{name:'Roads'}],complaints:[{id:'1',reference:'CT-1',status:'Submitted',priority:'High',department:'Roads'}]};
test('accepts a consistent dataset',()=>{assert.equal(auditDataset(good).valid,true)});
test('detects duplicate IDs and references',()=>{const result=auditDataset({...good,complaints:[...good.complaints,{...good.complaints[0]}]});assert.match(result.errors.join(' '),/duplicate complaint id/);assert.match(result.errors.join(' '),/duplicate complaint reference/)});
test('detects unsupported statuses and priorities',()=>{const result=auditDataset({...good,complaints:[{...good.complaints[0],status:'Unknown',priority:'Urgent'}]});assert.equal(result.errors.length,2)});
test('detects unknown department references',()=>{assert.match(auditDataset({...good,complaints:[{...good.complaints[0],department:'Unknown'}]}).errors.join(' '),/department is unknown/)});
test('rejects malformed top-level data',()=>{assert.equal(auditDataset({}).valid,false)});
