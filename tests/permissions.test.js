'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {hasPermission,assertPermission}=require('../lib/permissions');
test('citizen can create complaints but cannot manage users',()=>{assert.equal(hasPermission('citizen','complaint','create'),true);assert.equal(hasPermission('citizen','user','manage'),false);});
test('officer can update status but cannot delete complaints',()=>{assert.equal(hasPermission('officer','complaint','update_status'),true);assert.equal(hasPermission('officer','complaint','delete'),false);});
test('admin has all declared permissions and unknown roles are denied',()=>{assert.equal(hasPermission('admin','user','manage'),true);assert.equal(hasPermission('root','complaint','delete'),false);assert.throws(()=>assertPermission('citizen','complaint','delete'),{statusCode:403});});
