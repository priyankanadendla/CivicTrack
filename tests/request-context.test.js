const test=require('node:test'),assert=require('node:assert/strict');const {createRequestContext,withRequestId}=require('../lib/request-context');
test('preserves a safe request ID',()=>assert.equal(createRequestContext({'x-request-id':'req-123'}).requestId,'req-123'));
test('replaces unsafe request IDs',()=>assert.notEqual(createRequestContext({'x-request-id':'bad id'}).requestId,'bad id'));
test('adds ID to structured log fields',()=>assert.deepEqual(withRequestId({requestId:'req-1'},{event:'created'}),{event:'created',requestId:'req-1'}));
test('rejects invalid context',()=>assert.throws(()=>withRequestId({},{}),TypeError));