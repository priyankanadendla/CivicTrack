'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {canTransition,validateTransition,getAllowedTransitions}=require('../lib/status-transitions');
test('allows normal complaint lifecycle transitions',()=>{assert.equal(canTransition('Submitted','In Progress'),true);assert.equal(canTransition('In Progress','Resolved'),true)});
test('allows reopening a resolved complaint',()=>{assert.equal(canTransition('Resolved','In Progress'),true)});
test('prevents rejected complaints from reopening',()=>{assert.equal(canTransition('Rejected','Submitted'),false)});
test('returns helpful validation reasons',()=>{assert.match(validateTransition('Submitted','Resolved').reason,/not allowed/);assert.match(validateTransition('Mystery','Resolved').reason,/Unknown current/)});
test('returns a defensive list of allowed transitions',()=>{const list=getAllowedTransitions('Submitted');list.push('Fake');assert.deepEqual(getAllowedTransitions('Submitted'),['In Progress','Rejected'])});
