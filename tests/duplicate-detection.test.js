'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {similarity,findLikelyDuplicates}=require('../lib/duplicate-detection');
test('computes token overlap independent of case',()=>{assert.equal(similarity('Broken Street Light','broken street light'),1)});
test('returns no similarity for unrelated descriptions',()=>{assert.equal(similarity('water supply','garbage pickup'),0)});
test('finds same-area likely duplicates in score order',()=>{const rows=[{id:'1',area:'Ward 2',title:'Street light broken near park'},{id:'2',area:'Ward 3',title:'Street light broken near park'}];const found=findLikelyDuplicates({id:'3',area:'ward 2',title:'Street light broken near park'},rows);assert.equal(found.length,1);assert.equal(found[0].complaint.id,'1')});
test('excludes the same record and different areas',()=>{assert.equal(findLikelyDuplicates({id:'1',area:'A',title:'Road issue'},[{id:'1',area:'A',title:'Road issue'},{id:'2',area:'B',title:'Road issue'}]).length,0)});
test('validates threshold',()=>{assert.throws(()=>findLikelyDuplicates({area:'A'},[],{threshold:2}),/threshold/)});
