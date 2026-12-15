const test=require('node:test'),assert=require('node:assert/strict');const {resolveChannels,normalizePreferences}=require('../lib/notification-preferences');
test('uses opted-in channels with verified contacts',()=>assert.deepEqual(resolveChannels({email:true,sms:true},{email:true,sms:false}),['email','inApp']));
test('defaults unspecified preferences to enabled',()=>assert.deepEqual(normalizePreferences({email:false}),{email:false,sms:true,inApp:true}));
test('rejects array preferences',()=>assert.throws(()=>normalizePreferences([]),TypeError));