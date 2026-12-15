'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {resolveDepartment}=require('../lib/category-routing');
test('matches categories case-insensitively',()=>assert.equal(resolveDepartment(' WATER SUPPLY ',{'Water Supply':'d3'}),'d3'));
test('uses fallback for unknown or blank categories',()=>{assert.equal(resolveDepartment('Roads',{'Water Supply':'d3'},'General'),'General');assert.equal(resolveDepartment('',{},null),null);});