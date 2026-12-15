'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {suppressSmallGroups}=require('../lib/public-statistics');
test('suppresses groups below threshold',()=>assert.deepEqual(suppressSmallGroups([{ward:'A',count:2},{ward:'B',count:8}]),[{ward:'A',count:null,suppressed:true},{ward:'B',count:8,suppressed:false}]));
test('validates threshold and counts',()=>{assert.throws(()=>suppressSmallGroups([],{minimumCount:1}),/at least 2/);assert.throws(()=>suppressSmallGroups([{count:-1}]),/non-negative/);});