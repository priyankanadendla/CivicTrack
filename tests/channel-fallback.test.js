'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {selectDeliveryChannel}=require('../lib/channel-fallback');
test('uses the preferred channel when available',()=>assert.deepEqual(selectDeliveryChannel('sms',['sms','email']),{channel:'sms',usedFallback:false,reason:'channel-available'}));
test('selects configured fallback or reports no channel',()=>{assert.equal(selectDeliveryChannel('sms',['email'],{sms:['sms','email']}).channel,'email');assert.equal(selectDeliveryChannel('sms',[]).channel,null);});