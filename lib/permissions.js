'use strict';
const PERMISSIONS=Object.freeze({complaint:['create','read_own','read_all','update_own','update_status','delete'],department:['read','manage'],user:['manage'],report:['read']});
const ROLE_PERMISSIONS=Object.freeze({citizen:['complaint:create','complaint:read_own','complaint:update_own','department:read'],officer:['complaint:read_all','complaint:update_status','department:read','report:read'],admin:Object.entries(PERMISSIONS).flatMap(([r,actions])=>actions.map(a=>`${r}:${a}`))});
function hasPermission(role,resource,action){if(!Object.hasOwn(ROLE_PERMISSIONS,role)||!Object.hasOwn(PERMISSIONS,resource)||!PERMISSIONS[resource].includes(action))return false;return ROLE_PERMISSIONS[role].includes(`${resource}:${action}`);}
function assertPermission(role,resource,action){if(!hasPermission(role,resource,action)){const e=new Error('You do not have permission to perform this action.');e.statusCode=403;throw e;}return true;}
module.exports={PERMISSIONS,ROLE_PERMISSIONS,hasPermission,assertPermission};
