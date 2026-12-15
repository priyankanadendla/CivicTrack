'use strict';
function validateFeedback({rating,comment=''}={}, {maxLength=1000}={}) {
 const errors=[];
 if(!Number.isInteger(rating)||rating<1||rating>5)errors.push('rating must be an integer from 1 to 5.');
 if(typeof comment!=='string')errors.push('comment must be a string.');
 else if(comment.trim().length>maxLength)errors.push(`comment must be ${maxLength} characters or fewer.`);
 return {valid:errors.length===0,errors,value:errors.length===0?{rating,comment:comment.trim()}:null};
}
module.exports={validateFeedback};
