'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {chooseDepartment}=require('../lib/department-assignment');
const depts=[{name:'Roads'},{name:'Water'},{name:'Waste'}];
test('chooses department with fewest active complaints',()=>{const result=chooseDepartment(depts,[{department:'Roads',status:'Submitted'},{department:'Roads',status:'In Progress'},{department:'Water',status:'Resolved'}]);assert.equal(result.department.name,'Water');assert.equal(result.activeComplaintCount,0)});
test('breaks equal workload ties alphabetically',()=>{assert.equal(chooseDepartment([{name:'Water'},{name:'Roads'}],[]).department.name,'Roads')});
test('ignores closed complaints in workload',()=>{assert.equal(chooseDepartment([{name:'Water'}],[{department:'Water',status:'Resolved'}]).activeComplaintCount,0)});
test('respects department capacity',()=>{assert.equal(chooseDepartment([{name:'A',capacity:1}],[{department:'A',status:'Submitted'}]),null)});
test('validates collection inputs',()=>{assert.throws(()=>chooseDepartment(null,[]),/arrays/)});
