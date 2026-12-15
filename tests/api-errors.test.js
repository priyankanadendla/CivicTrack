'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {normalizeApiError}=require('../lib/api-errors');
test('maps known errors to safe public messages',()=>assert.deepEqual(normalizeApiError({statusCode:404,message:'secret path'},'req-1'),{statusCode:404,body:{error:'The requested resource was not found.',requestId:'req-1'}}));
test('hides internal details and defaults to 500',()=>{const r=normalizeApiError(new Error('database password leaked'));assert.equal(r.statusCode,500);assert.doesNotMatch(JSON.stringify(r.body),/password|database/);});