'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {planNotificationRetry}=require('../lib/notification-retry');
test('uses capped exponential delays',()=>{assert.equal(planNotificationRetry({attempt:1,failedAt:'2026-12-15T10:00:00Z'}).delayMs,1000);assert.equal(planNotificationRetry({attempt:4,baseDelayMs:1000,maxDelayMs:5000}).delayMs,5000);});
test('stops after maximum attempts',()=>assert.deepEqual(planNotificationRetry({attempt:5,maxAttempts:5}),{retry:false,reason:'maximum-attempts-reached',nextAttemptAt:null}));