'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {renderNotification}=require('../lib/notifications');
test('renders a complaint received message',()=>{const n=renderNotification('complaint_received',{reference:'CT-1',citizen:'Asha'});assert.match(n.subject,/CT-1/);assert.match(n.message,/Asha/)});
test('renders status updates',()=>{assert.match(renderNotification('status_changed',{reference:'CT-2',status:'In Progress'}).message,/In Progress/)});
test('uses a safe default resolution note',()=>{assert.match(renderNotification('complaint_resolved',{reference:'CT-3'}).message,/addressed/)});
test('rejects unknown template types',()=>{assert.throws(()=>renderNotification('password_reset',{reference:'CT-1'}),/Unsupported/)});
test('requires reference and status fields',()=>{assert.throws(()=>renderNotification('complaint_received',{}),/reference/);assert.throws(()=>renderNotification('status_changed',{reference:'CT-1'}),/status/)});
