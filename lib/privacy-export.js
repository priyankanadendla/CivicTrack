'use strict';
function anonymizeComplaints(complaints) {
 if(!Array.isArray(complaints))throw new TypeError('complaints must be an array.');
 const identities=new Map();
 const redactText=value=>String(value??'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[redacted-email]').replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g,'[redacted-phone]');
 return complaints.map(item=>{const identity=String(item.citizen??'Unknown');if(!identities.has(identity))identities.set(identity,`Citizen-${identities.size+1}`);const output={...item,citizen:identities.get(identity)};for(const field of ['email','phone','contactNumber'])if(field in output)output[field]='[redacted]';if('description'in output)output.description=redactText(output.description);return output;});
}
module.exports={anonymizeComplaints};
