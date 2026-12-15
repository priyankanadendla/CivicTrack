'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {validateAttachment,DEFAULT_MAX_BYTES}=require('../lib/attachment-validation');
test('accepts supported PDF metadata',()=>{assert.equal(validateAttachment({name:'notice.pdf',mimeType:'application/pdf',size:100}).valid,true)});
test('rejects unsupported extensions',()=>{assert.match(validateAttachment({name:'run.exe',mimeType:'application/octet-stream',size:2}).errors.join(' '),/extension/)});
test('rejects MIME and extension mismatch',()=>{assert.match(validateAttachment({name:'photo.png',mimeType:'image/jpeg',size:2}).errors.join(' '),/MIME/)});
test('rejects traversal and control characters',()=>{assert.equal(validateAttachment({name:'../secret.pdf',mimeType:'application/pdf',size:2}).valid,false)});
test('enforces file size and positive integer',()=>{assert.equal(validateAttachment({name:'a.pdf',mimeType:'application/pdf',size:DEFAULT_MAX_BYTES+1}).valid,false);assert.equal(validateAttachment({name:'a.pdf',mimeType:'application/pdf',size:0}).valid,false)});
