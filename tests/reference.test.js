'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {generateReference,isValidReference}=require('../lib/reference');
test('generates date-stamped references',()=>{const x=generateReference(new Date('2026-12-15T12:00:00Z'));assert.match(x,/^CT-20261215-[A-F0-9]{8}$/);assert.equal(isValidReference(x),true);});
test('generates distinct values in a sample',()=>assert.equal(new Set(Array.from({length:20},()=>generateReference())).size,20));
test('rejects invalid dates and malformed references',()=>{assert.throws(()=>generateReference(new Date('invalid')),TypeError);assert.equal(isValidReference('CT-1001'),false);});
