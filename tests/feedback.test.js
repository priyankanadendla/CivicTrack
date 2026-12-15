'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {summarizeFeedback}=require('../lib/feedback');
test('calculates count, average and distribution',()=>{const s=summarizeFeedback([{rating:5},{rating:3},{rating:4}]);assert.equal(s.count,3);assert.equal(s.average,4);assert.equal(s.distribution[5],1)});
test('counts positive and negative feedback',()=>{const s=summarizeFeedback([1,2,3,4,5].map(rating=>({rating})));assert.equal(s.positiveCount,2);assert.equal(s.negativeCount,2)});
test('ignores invalid ratings and reports them',()=>{assert.equal(summarizeFeedback([{rating:0},{rating:6},{rating:4.5}]).invalidCount,3)});
test('handles empty feedback',()=>{assert.equal(summarizeFeedback([]).average,0)});
test('requires an array',()=>{assert.throws(()=>summarizeFeedback(null),/array/)});
