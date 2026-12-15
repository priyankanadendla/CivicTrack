'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateCsvHeaders}=require('../lib/csv-headers');
test('accepts required headers regardless of case and whitespace',()=>assert.equal(validateCsvHeaders([' Title ','CITIZEN'],{required:['title','citizen']}).valid,true));
test('reports duplicate and missing headers',()=>{const r=validateCsvHeaders(['title','Title'],{required:['title','area']});assert.deepEqual(r.duplicates,['title']);assert.deepEqual(r.missing,['area']);assert.equal(r.valid,false);});