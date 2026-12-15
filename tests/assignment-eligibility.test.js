const test=require('node:test'),a=require('node:assert/strict'),{evaluateAssignment}=require('../lib/assignment-eligibility');
test('allows active department with matching category',()=>a.equal(evaluateAssignment({category:'Roads'},{id:2},{requiredCategories:['Roads']}).eligible,true));
test('rejects inactive department',()=>a.ok(evaluateAssignment({category:'Roads'},{id:2},{active:false}).reasons.includes('department_inactive')));
test('rejects unsupported category',()=>a.equal(evaluateAssignment({category:'Water'},{id:2},{requiredCategories:['Roads']}).eligible,false));
test('rejects assignment to same department',()=>a.ok(evaluateAssignment({category:'Roads',departmentId:2},{id:2}).reasons.includes('already_assigned')));