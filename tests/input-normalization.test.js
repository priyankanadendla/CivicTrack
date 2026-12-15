const test=require('node:test'),a=require('node:assert/strict'),{normalizeText,normalizeEmail}=require('../lib/input-normalization');
test('normalizes whitespace and unicode',()=>a.equal(normalizeText('  Hello   CivicTrack  '),'Hello CivicTrack'));
test('enforces maximum length',()=>a.throws(()=>normalizeText('abcdef',{maxLength:3}),RangeError));
test('normalizes email case',()=>a.equal(normalizeEmail(' User@Example.COM '),'user@example.com'));
test('rejects invalid email',()=>a.throws(()=>normalizeEmail('not-an-email'),TypeError));