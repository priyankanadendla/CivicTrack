'use strict';
const ALLOWED_PURPOSES=new Set(['case-updates','service-surveys','public-announcements']);
function evaluateConsent(consent,purpose,{required=true}={}) {
 if(!ALLOWED_PURPOSES.has(purpose))throw new RangeError('Unsupported consent purpose.');
 if(!consent||typeof consent!=='object'||Array.isArray(consent))return {allowed:!required,reason:required?'consent-record-missing':'optional-consent-not-required'};
 const entry=consent[purpose];if(entry===true)return {allowed:true,reason:'consent-granted'};
 if(entry===false)return {allowed:false,reason:'consent-withdrawn'};
 return {allowed:!required,reason:required?'consent-not-recorded':'optional-consent-not-required'};
}
module.exports={evaluateConsent,ALLOWED_PURPOSES};