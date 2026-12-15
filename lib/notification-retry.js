'use strict';
function planNotificationRetry({attempt,maxAttempts=5,baseDelayMs=1000,maxDelayMs=60000,failedAt=new Date()}) {
 for(const [name,value] of Object.entries({attempt,maxAttempts,baseDelayMs,maxDelayMs})) if(!Number.isInteger(value)||value<0) throw new RangeError(`${name} must be a non-negative integer.`);
 if(attempt<1) throw new RangeError('attempt must start at 1.');
 if(maxAttempts<1||baseDelayMs<1||maxDelayMs<baseDelayMs) throw new RangeError('Retry limits are inconsistent.');
 if(attempt>=maxAttempts)return {retry:false,reason:'maximum-attempts-reached',nextAttemptAt:null};
 const failed=new Date(failedAt);if(Number.isNaN(failed.getTime()))throw new TypeError('failedAt must be a valid date.');
 const delayMs=Math.min(baseDelayMs*(2**(attempt-1)),maxDelayMs);
 return {retry:true,delayMs,nextAttemptAt:new Date(failed.getTime()+delayMs).toISOString()};
}
module.exports={planNotificationRetry};
