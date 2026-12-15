'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {normalizeWardCode}=require('../lib/ward-codes');
test('normalizes numeric and prefixed identifiers',()=>{assert.equal(normalizeWardCode(' ward_7 ').code,'WARD-007');assert.equal(normalizeWardCode('0008').code,'WARD-008');});
test('rejects invalid ward identifiers',()=>{assert.equal(normalizeWardCode('').valid,false);assert.equal(normalizeWardCode('WARD-NORTH').valid,false);assert.equal(normalizeWardCode('10000').valid,false);});