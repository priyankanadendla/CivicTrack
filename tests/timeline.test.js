const test=require('node:test'),a=require('node:assert/strict'),{buildTimeline}=require('../lib/timeline');
test('sorts events chronologically',()=>a.deepEqual(buildTimeline([{type:'closed',timestamp:'2026-01-03'},{type:'created',timestamp:'2026-01-01'}]).map(x=>x.type),['created','closed']));
test('preserves input order for equal timestamps',()=>a.deepEqual(buildTimeline([{type:'a',timestamp:'2026-01-01'},{type:'b',timestamp:'2026-01-01'}]).map(x=>x.type),['a','b']));
test('normalizes timestamps to ISO',()=>a.equal(buildTimeline([{type:'x',timestamp:'2026-01-01'}])[0].timestamp,'2026-01-01T00:00:00.000Z'));
test('rejects invalid dates',()=>a.throws(()=>buildTimeline([{type:'x',timestamp:'bad'}]),TypeError));