'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateFeedback}=require('../lib/feedback-validation');
test('accepts valid rating and trims text',()=>assert.deepEqual(validateFeedback({rating:5,comment:' Helpful '}).value,{rating:5,comment:'Helpful'}));
test('rejects invalid ratings and comments',()=>{assert.equal(validateFeedback({rating:6,comment:'ok'}).valid,false);assert.equal(validateFeedback({rating:3,comment:12}).valid,false);assert.equal(validateFeedback({rating:3,comment:'long'},{maxLength:2}).valid,false);});