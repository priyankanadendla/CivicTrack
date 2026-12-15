'use strict';
function validateComplaintComment(comment,{maxLength=2000,allowLinks=false}={}) {
 const errors=[];if(typeof comment!=='string')return {valid:false,errors:['Comment must be text.'],value:null};
 const value=comment.normalize('NFC').trim();
 if(!value)errors.push('Comment cannot be empty.');
 if(value.length>maxLength)errors.push(`Comment must be ${maxLength} characters or fewer.`);
 if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value))errors.push('Comment contains unsupported control characters.');
 if(!allowLinks&&/(https?:\/\/|www\.)/i.test(value))errors.push('Links are not allowed in comments.');
 return {valid:errors.length===0,errors,value:errors.length===0?value:null};
}
module.exports={validateComplaintComment};