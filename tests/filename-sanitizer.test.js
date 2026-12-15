const test=require('node:test'),assert=require('node:assert/strict');const {sanitizeFilename}=require('../lib/filename-sanitizer');
test('strips traversal path',()=>assert.equal(sanitizeFilename('../../private/report.PDF'),'report.pdf'));
test('normalizes unsafe characters',()=>assert.equal(sanitizeFilename('citizen photo!!.JPG'),'citizen-photo.jpg'));
test('limits filename length',()=>assert.ok(sanitizeFilename('a'.repeat(200)+'.png',{maxLength:40}).length<=40));
test('rejects blank name',()=>assert.throws(()=>sanitizeFilename('  '),TypeError));