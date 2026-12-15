'use strict';
function resolveDepartment(category,routing,fallback=null) {
 if(!routing||typeof routing!=='object'||Array.isArray(routing))throw new TypeError('routing must be an object.');
 const normalized=String(category??'').trim().toLowerCase();if(!normalized)return fallback;
 const entry=Object.entries(routing).find(([name])=>name.trim().toLowerCase()===normalized);
 return entry?entry[1]:fallback;
}
module.exports={resolveDepartment};
