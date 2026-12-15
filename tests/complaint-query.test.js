'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {queryComplaints}=require('../lib/complaint-query');
const rows=[{reference:'CT-2',title:'Road damage',area:'North Ward',status:'Submitted',priority:'High',department:'Roads'},{reference:'CT-10',title:'Water leak',area:'South Ward',status:'In Progress',priority:'Low',department:'Water'},{reference:'CT-3',title:'Road light',area:'North Ward',status:'Resolved',priority:'Medium',department:'Roads'}];
test('search is case-insensitive across fields',()=>assert.deepEqual(queryComplaints(rows,{search:'NORTH'}).map(x=>x.reference),['CT-2','CT-3']));
test('combines filters',()=>assert.deepEqual(queryComplaints(rows,{status:'Submitted',priority:'High',department:'Roads',area:'north'}).map(x=>x.reference),['CT-2']));
test('sorts safely with numeric-aware order',()=>{assert.deepEqual(queryComplaints(rows,{sortBy:'reference'}).map(x=>x.reference),['CT-2','CT-3','CT-10']);assert.throws(()=>queryComplaints(rows,{sortBy:'password'}),RangeError);});
test('rejects non-array input',()=>assert.throws(()=>queryComplaints({},{}),TypeError));
