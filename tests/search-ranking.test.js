'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {rankComplaints}=require('../lib/search-ranking');
test('ranks exact references and titles above descriptions',()=>{const r=rankComplaints('CT-1001',[{reference:'CT-1001',title:'Streetlight',description:''},{reference:'CT-2',title:'CT-1001',description:''},{reference:'CT-3',title:'Other',description:'CT-1001 issue'}]);assert.deepEqual(r.map(x=>x.searchScore),[100,90,20]);});
test('returns no results for empty query',()=>assert.deepEqual(rankComplaints(' ',[]),[]));