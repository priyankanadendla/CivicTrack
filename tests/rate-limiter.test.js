'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createRateLimiter}=require('../lib/rate-limiter');
test('allows requests up to the configured limit',()=>{let now=100;const l=createRateLimiter({limit:2,windowMs:1000,now:()=>now});assert.equal(l.check('ip').allowed,true);assert.equal(l.check('ip').remaining,0);assert.equal(l.check('ip').allowed,false)});
test('tracks clients independently',()=>{const l=createRateLimiter({limit:1});assert.equal(l.check('a').allowed,true);assert.equal(l.check('b').allowed,true)});
test('expires requests outside the sliding window',()=>{let now=0;const l=createRateLimiter({limit:1,windowMs:10,now:()=>now});l.check('ip');now=11;assert.equal(l.check('ip').allowed,true)});
test('supports resetting one client or all clients',()=>{const l=createRateLimiter({limit:1});l.check('a');l.reset('a');assert.equal(l.check('a').allowed,true);l.reset();assert.equal(l.size(),0)});
test('validates configuration and keys',()=>{assert.throws(()=>createRateLimiter({limit:0}),/positive/);assert.throws(()=>createRateLimiter().check(''),/key/)});
