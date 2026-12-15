const test=require('node:test'),a=require('node:assert/strict'),{validateBulkItems}=require('../lib/bulk-validation');
test('returns per-item validation results',()=>{const r=validateBulkItems([1,-1,2],{validate:x=>x>0});a.equal(r.valid,false);a.equal(r.validCount,2);a.equal(r.invalidCount,1)});
test('captures validator exceptions',()=>a.equal(validateBulkItems([1],{validate:()=>{throw Error('bad')}}).results[0].errors[0],'bad'));
test('enforces maximum batch size',()=>a.throws(()=>validateBulkItems([1,2],{maxItems:1,validate:()=>true}),RangeError));
test('rejects missing validator',()=>a.throws(()=>validateBulkItems([]),TypeError));