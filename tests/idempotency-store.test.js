const test=require('node:test'),assert=require('node:assert/strict');const {IdempotencyStore}=require('../lib/idempotency-store');
test('stores and retrieves result',()=>{const s=new IdempotencyStore();s.set('req-1',{ok:true});assert.deepEqual(s.get('req-1'),{ok:true});});
test('expires after TTL',()=>{let t=0;const s=new IdempotencyStore({ttlMs:10,now:()=>t});s.set('a',1);t=11;assert.equal(s.get('a'),undefined);});
test('evicts oldest entry at capacity',()=>{const s=new IdempotencyStore({maxEntries:1});s.set('a',1);s.set('b',2);assert.equal(s.get('a'),undefined);});
test('rejects blank key',()=>assert.throws(()=>new IdempotencyStore().get(''),TypeError));