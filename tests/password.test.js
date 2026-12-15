'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {hashPassword,verifyPassword}=require('../lib/password');
test('uses unique salts and verifies matching passwords',async()=>{const a=await hashPassword('correct horse battery'),b=await hashPassword('correct horse battery');assert.notEqual(a,b);assert.equal(await verifyPassword('correct horse battery',a),true);assert.equal(await verifyPassword('wrong password',a),false);});
test('rejects weak passwords and malformed hashes',async()=>{await assert.rejects(hashPassword('short'),RangeError);assert.equal(await verifyPassword('x','bad'),false);});
