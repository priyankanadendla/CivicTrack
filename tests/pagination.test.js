'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {paginate}=require('../lib/pagination');
test('returns page and navigation metadata',()=>{const r=paginate([1,2,3,4,5],{page:2,pageSize:2});assert.deepEqual(r.items,[3,4]);assert.equal(r.totalPages,3);assert.equal(r.hasPreviousPage,true);assert.equal(r.hasNextPage,true);});
test('handles empty and out-of-range pages',()=>{assert.deepEqual(paginate([]).items,[]);assert.deepEqual(paginate([1],{page:5,pageSize:1}).items,[]);});
test('validates limits and defaults',()=>{assert.equal(paginate([1]).pageSize,10);assert.throws(()=>paginate([],{page:0}),RangeError);assert.throws(()=>paginate([],{pageSize:101}),RangeError);assert.throws(()=>paginate({},{}),TypeError);});
